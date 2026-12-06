import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { FlagStatus, NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateFlagDto, ReviewFlagDto } from './dto/moderation.dto';

@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async createFlag(reporterId: string, dto: CreateFlagDto) {
    if (!dto.postId && !dto.commentId) {
      throw new BadRequestException('Either postId or commentId is required');
    }

    if (dto.postId) {
      const post = await this.prisma.post.findUnique({ where: { id: dto.postId } });
      if (!post) throw new NotFoundException('Post not found');
    }
    if (dto.commentId) {
      const comment = await this.prisma.comment.findUnique({ where: { id: dto.commentId } });
      if (!comment) throw new NotFoundException('Comment not found');
    }

    return this.prisma.flag.create({
      data: {
        reason: dto.reason.trim(),
        details: dto.details?.trim() || null,
        reporterId,
        postId: dto.postId || null,
        commentId: dto.commentId || null,
      },
    });
  }

  async listFlags(status?: FlagStatus) {
    return this.prisma.flag.findMany({
      where: status ? { status } : undefined,
      include: {
        reporter: { select: { id: true, username: true, displayName: true } },
        reviewedBy: { select: { id: true, username: true, displayName: true } },
        post: {
          select: {
            id: true,
            title: true,
            content: true,
            author: { select: { id: true, username: true, displayName: true } },
          },
        },
        comment: {
          select: {
            id: true,
            content: true,
            postId: true,
            author: { select: { id: true, username: true, displayName: true } },
          },
        },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async reviewFlag(flagId: string, reviewerId: string, dto: ReviewFlagDto) {
    const flag = await this.prisma.flag.findUnique({ where: { id: flagId } });
    if (!flag) {
      throw new NotFoundException('Report not found');
    }

    const updated = await this.prisma.flag.update({
      where: { id: flagId },
      data: {
        status: dto.status,
        reviewedById: reviewerId,
        resolutionNote: dto.resolutionNote?.trim() || null,
      },
    });

    if (dto.status === FlagStatus.APPROVED && dto.deleteTarget) {
      if (flag.commentId) {
        await this.prisma.comment.deleteMany({ where: { id: flag.commentId } });
      } else if (flag.postId) {
        await this.prisma.post.deleteMany({ where: { id: flag.postId } });
      }
    }

    await this.notifications.createNotification({
      userId: flag.reporterId,
      actorId: reviewerId,
      type: NotificationType.MODERATION,
      title: `Your report was ${dto.status.toLowerCase()}`,
      body: dto.resolutionNote?.trim() || `Moderator marked your report as ${dto.status.toLowerCase()}.`,
      link: flag.postId ? `/posts/${flag.postId}` : '/notifications',
    });

    return updated;
  }
}