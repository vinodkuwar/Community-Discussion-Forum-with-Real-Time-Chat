import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateCommentDto, UpdateCommentDto } from './dto/comment.dto';

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(postId: string, userId: string, actorName: string, dto: CreateCommentDto) {
    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post) {
      throw new NotFoundException('Post not found');
    }

    let parentComment: { id: string; authorId: string } | null = null;
    if (dto.parentId) {
      parentComment = await this.prisma.comment.findUnique({
        where: { id: dto.parentId },
        select: { id: true, authorId: true },
      });
      if (!parentComment) {
        throw new NotFoundException('Parent comment not found');
      }
    }

    const comment = await this.prisma.comment.create({
      data: {
        content: dto.content.trim(),
        postId,
        authorId: userId,
        parentId: dto.parentId || null,
      },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, role: true },
        },
      },
    });

    const notifiedUsers = new Set<string>([userId]);

    // Notify parent comment author on reply
    if (parentComment && !notifiedUsers.has(parentComment.authorId)) {
      notifiedUsers.add(parentComment.authorId);
      await this.notifications.createNotification({
        userId: parentComment.authorId,
        actorId: userId,
        type: NotificationType.REPLY,
        title: `${actorName} replied to your comment`,
        body: dto.content.trim().slice(0, 140),
        link: `/posts/${postId}`,
      });
    }

    // Notify post author on new comment
    if (!notifiedUsers.has(post.authorId)) {
      notifiedUsers.add(post.authorId);
      await this.notifications.createNotification({
        userId: post.authorId,
        actorId: userId,
        type: NotificationType.REPLY,
        title: `${actorName} commented on "${post.title.slice(0, 50)}"`,
        body: dto.content.trim().slice(0, 140),
        link: `/posts/${postId}`,
      });
    }

    // Parse @username mentions
    const mentionMatches = Array.from(dto.content.matchAll(/@([a-zA-Z0-9_]{3,24})/g)).map((m) =>
      m[1].toLowerCase(),
    );
    const uniqueMentions = Array.from(new Set(mentionMatches)).slice(0, 5);
    if (uniqueMentions.length > 0) {
      const mentionedUsers = await this.prisma.user.findMany({
        where: { username: { in: uniqueMentions } },
        select: { id: true },
      });
      for (const mu of mentionedUsers) {
        if (!notifiedUsers.has(mu.id)) {
          notifiedUsers.add(mu.id);
          await this.notifications.createNotification({
            userId: mu.id,
            actorId: userId,
            type: NotificationType.MENTION,
            title: `${actorName} mentioned you`,
            body: dto.content.trim().slice(0, 140),
            link: `/posts/${postId}`,
          });
        }
      }
    }

    return comment;
  }

  async update(commentId: string, userId: string, userRole: Role, dto: UpdateCommentDto) {
    const existing = await this.prisma.comment.findUnique({ where: { id: commentId } });
    if (!existing) {
      throw new NotFoundException('Comment not found');
    }
    if (existing.authorId !== userId && userRole !== Role.ADMIN && userRole !== Role.MOD) {
      throw new ForbiddenException('You can only edit your own comments');
    }

    return this.prisma.comment.update({
      where: { id: commentId },
      data: { content: dto.content.trim() },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, role: true },
        },
      },
    });
  }

  async delete(commentId: string, userId: string, userRole: Role) {
    const existing = await this.prisma.comment.findUnique({ where: { id: commentId } });
    if (!existing) {
      throw new NotFoundException('Comment not found');
    }
    if (existing.authorId !== userId && userRole !== Role.ADMIN && userRole !== Role.MOD) {
      throw new ForbiddenException('You can only delete your own comments');
    }
    await this.prisma.comment.delete({ where: { id: commentId } });
    return { success: true };
  }
}