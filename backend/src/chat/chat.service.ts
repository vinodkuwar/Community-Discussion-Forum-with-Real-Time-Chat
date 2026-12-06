import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, RoomType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeService } from '../realtime/realtime.service';
import { CreateRoomDto } from './dto/chat.dto';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '');
}

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeService,
  ) {}

  async listRoomsForUser(userId: string) {
    const onlineIds = new Set(this.realtime.getOnlineUserIds());

    const rooms = await this.prisma.room.findMany({
      where: {
        OR: [
          { type: RoomType.PUBLIC },
          { members: { some: { userId } } },
        ],
      },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, username: true, displayName: true, avatarUrl: true, isOnline: true },
            },
          },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            sender: {
              select: { id: true, username: true, displayName: true },
            },
          },
        },
        _count: { select: { members: true, messages: true } },
      },
      orderBy: [{ type: 'asc' }, { updatedAt: 'desc' }],
    });

    return rooms.map((room) => {
      const isMember = room.members.some((m) => m.userId === userId);
      const otherMember =
        room.type === RoomType.DM ? room.members.find((m) => m.userId !== userId)?.user : null;

      return {
        id: room.id,
        name: room.type === RoomType.DM && otherMember ? otherMember.displayName : room.name,
        slug: room.slug,
        description: room.description,
        type: room.type,
        isMember,
        memberCount: room._count.members,
        messageCount: room._count.messages,
        lastMessage: room.messages[0] || null,
        otherUser: otherMember
          ? { ...otherMember, isOnline: onlineIds.has(otherMember.id) || otherMember.isOnline }
          : null,
        updatedAt: room.updatedAt,
      };
    });
  }

  async createPublicRoom(userId: string, dto: CreateRoomDto) {
    const baseSlug = slugify(dto.name) || 'channel';
    const existing = await this.prisma.room.findUnique({ where: { slug: baseSlug } });
    const slug = existing ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const room = await this.prisma.room.create({
      data: {
        name: dto.name.trim(),
        slug,
        description: dto.description?.trim(),
        type: RoomType.PUBLIC,
        createdById: userId,
        members: {
          create: { userId, role: 'OWNER' },
        },
      },
    });

    return room;
  }

  async ensureRoomAccess(roomId: string, userId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { members: { where: { userId } } },
    });

    if (!room) {
      throw new NotFoundException('Chat room not found');
    }

    if (room.members.length === 0) {
      if (room.type === RoomType.PUBLIC) {
        await this.prisma.roomMember.upsert({
          where: { roomId_userId: { roomId, userId } },
          update: {},
          create: { roomId, userId, role: 'MEMBER' },
        });
      } else {
        throw new ForbiddenException('You are not a member of this room');
      }
    }

    return room;
  }

  async startDm(userId: string, targetUserId: string) {
    if (userId === targetUserId) {
      throw new BadRequestException('Cannot start a direct message with yourself');
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, username: true, displayName: true, avatarUrl: true, isOnline: true },
    });
    if (!targetUser) {
      throw new NotFoundException('Target user not found');
    }

    const dmKey = [userId, targetUserId].sort().join(':');
    let room = await this.prisma.room.findUnique({
      where: { dmKey },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, username: true, displayName: true, avatarUrl: true, isOnline: true },
            },
          },
        },
      },
    });

    if (!room) {
      room = await this.prisma.room.create({
        data: {
          name: `DM`,
          type: RoomType.DM,
          dmKey,
          createdById: userId,
          members: {
            create: [{ userId }, { userId: targetUserId }],
          },
        },
        include: {
          members: {
            include: {
              user: {
                select: { id: true, username: true, displayName: true, avatarUrl: true, isOnline: true },
              },
            },
          },
        },
      });
    }

    return {
      id: room.id,
      name: targetUser.displayName,
      type: room.type,
      otherUser: {
        ...targetUser,
        isOnline: this.realtime.isUserOnline(targetUser.id) || targetUser.isOnline,
      },
    };
  }

  async getMessages(roomId: string, userId: string, limit = 60) {
    await this.ensureRoomAccess(roomId, userId);

    const messages = await this.prisma.message.findMany({
      where: { roomId },
      include: {
        sender: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, role: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
    });

    return messages.reverse();
  }

  async sendMessage(roomId: string, senderId: string, content: string) {
    const trimmed = content.trim();
    if (!trimmed) {
      throw new BadRequestException('Message cannot be empty');
    }

    const room = await this.ensureRoomAccess(roomId, senderId);

    const message = await this.prisma.message.create({
      data: {
        roomId,
        senderId,
        content: trimmed,
      },
      include: {
        sender: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, role: true },
        },
      },
    });

    await this.prisma.room.update({
      where: { id: roomId },
      data: { updatedAt: new Date() },
    });

    // Broadcast to everyone in the room
    this.realtime.emitToRoom(roomId, 'message:new', message);

    // If DM, also ensure recipient receives the message and a DM notification even if not yet joined to room socket
    if (room.type === RoomType.DM) {
      const members = await this.prisma.roomMember.findMany({
        where: { roomId },
        select: { userId: true },
      });
      for (const m of members) {
        if (m.userId !== senderId) {
          this.realtime.emitToUser(m.userId, 'dm:new', { roomId, message });
          await this.notifications.createNotification({
            userId: m.userId,
            actorId: senderId,
            type: NotificationType.DM,
            title: `New direct message from ${message.sender.displayName}`,
            body: trimmed.slice(0, 140),
            link: `/chat?room=${roomId}`,
          });
        }
      }
    }

    return message;
  }

  async getUserRoomIds(userId: string): Promise<string[]> {
    const memberships = await this.prisma.roomMember.findMany({
      where: { userId },
      select: { roomId: true },
    });
    return memberships.map((m) => m.roomId);
  }
}