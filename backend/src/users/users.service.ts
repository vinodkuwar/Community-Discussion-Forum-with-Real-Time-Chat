import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async listMembers(search?: string) {
    const onlineIds = new Set(this.realtime.getOnlineUserIds());
    const users = await this.prisma.user.findMany({
      where: search
        ? {
            OR: [
              { username: { contains: search, mode: 'insensitive' } },
              { displayName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      select: {
        id: true,
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        role: true,
        isOnline: true,
        lastSeenAt: true,
        createdAt: true,
        _count: { select: { posts: true, comments: true } },
      },
      orderBy: [{ isOnline: 'desc' }, { posts: { _count: 'desc' } }, { createdAt: 'asc' }],
      take: 50,
    });

    return users.map((u) => ({
      ...u,
      isOnline: onlineIds.has(u.id) || u.isOnline,
    }));
  }

  async getByUsername(username: string) {
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      select: {
        id: true,
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        role: true,
        isOnline: true,
        lastSeenAt: true,
        createdAt: true,
        _count: { select: { posts: true, comments: true } },
        posts: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: {
            category: true,
            tags: { include: { tag: true } },
            _count: { select: { comments: true } },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      ...user,
      isOnline: this.realtime.isUserOnline(user.id) || user.isOnline,
      posts: user.posts.map((p) => ({
        ...p,
        tags: p.tags.map((pt) => pt.tag),
      })),
    };
  }

  async updateRole(targetUserId: string, actorId: string, role: Role) {
    if (targetUserId === actorId) {
      throw new BadRequestException('Admins cannot demote or modify their own role here');
    }
    const existing = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }
    return this.prisma.user.update({
      where: { id: targetUserId },
      data: { role },
      select: {
        id: true,
        username: true,
        displayName: true,
        role: true,
      },
    });
  }
}