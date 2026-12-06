import { Injectable } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async createNotification(params: {
    userId: string;
    actorId?: string | null;
    type: NotificationType;
    title: string;
    body: string;
    link?: string;
  }) {
    if (params.actorId && params.actorId === params.userId) {
      return null;
    }

    const notification = await this.prisma.notification.create({
      data: {
        userId: params.userId,
        actorId: params.actorId || null,
        type: params.type,
        title: params.title,
        body: params.body,
        link: params.link || null,
      },
      include: {
        actor: {
          select: { id: true, username: true, displayName: true, avatarUrl: true },
        },
      },
    });

    const unreadCount = await this.prisma.notification.count({
      where: { userId: params.userId, isRead: false },
    });

    this.realtime.emitToUser(params.userId, 'notification:new', {
      notification,
      unreadCount,
    });

    return notification;
  }

  async listForUser(userId: string) {
    const [notifications, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        include: {
          actor: {
            select: { id: true, username: true, displayName: true, avatarUrl: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return { notifications, unreadCount };
  }

  async markRead(userId: string, id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    const unreadCount = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });
    return { success: true, unreadCount };
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { success: true, unreadCount: 0 };
  }
}