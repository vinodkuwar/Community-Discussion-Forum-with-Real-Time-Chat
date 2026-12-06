import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { ChatService } from './chat.service';

interface SocketUser {
  id: string;
  username: string;
  displayName: string;
  role: string;
}

@WebSocketGateway({
  cors: {
    origin: [process.env.FRONTEND_URL || 'http://localhost:3000', 'http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true,
  },
})
export class ChatGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly chatService: ChatService,
  ) {}

  afterInit(server: Server) {
    this.realtime.registerServer(server);

    // Authenticate JWT before socket connection completes so client.data.user is ready immediately on connect
    server.use(async (socket, next) => {
      try {
        const token =
          (socket.handshake.auth?.token as string | undefined) ||
          socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

        if (!token) {
          return next(new Error('Unauthorized'));
        }

        const payload = await this.jwtService.verifyAsync<{ sub: string }>(token, {
          secret: this.config.get<string>('JWT_SECRET') || 'dev-fallback-secret-change-in-env',
        });

        const user = await this.prisma.user.findUnique({
          where: { id: payload.sub },
          select: { id: true, username: true, displayName: true, role: true },
        });

        if (!user) {
          return next(new Error('Unauthorized'));
        }

        socket.data.user = user as SocketUser;
        next();
      } catch {
        next(new Error('Unauthorized'));
      }
    });

    this.logger.log('Socket.IO ChatGateway initialized');
  }

  async handleConnection(client: Socket) {
    const user = client.data.user as SocketUser | undefined;
    if (!user) {
      client.disconnect(true);
      return;
    }

    client.join(`user:${user.id}`);

    const roomIds = await this.chatService.getUserRoomIds(user.id);
    for (const roomId of roomIds) {
      client.join(`room:${roomId}`);
    }

    const becameOnline = this.realtime.addSocket(user.id, client.id);
    if (becameOnline) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { isOnline: true, lastSeenAt: new Date() },
      });
      this.realtime.broadcast('presence:update', {
        userId: user.id,
        isOnline: true,
        onlineUserIds: this.realtime.getOnlineUserIds(),
      });
    }

    client.emit('presence:snapshot', {
      onlineUserIds: this.realtime.getOnlineUserIds(),
    });
  }

  async handleDisconnect(client: Socket) {
    const user = client.data.user as SocketUser | undefined;
    if (!user) return;

    const wentOffline = this.realtime.removeSocket(user.id, client.id);
    if (wentOffline) {
      await this.prisma.user
        .update({
          where: { id: user.id },
          data: { isOnline: false, lastSeenAt: new Date() },
        })
        .catch(() => {});

      this.realtime.broadcast('presence:update', {
        userId: user.id,
        isOnline: false,
        onlineUserIds: this.realtime.getOnlineUserIds(),
      });
    }
  }

  @SubscribeMessage('room:join')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string },
  ) {
    const user = client.data.user as SocketUser | undefined;
    if (!user) throw new WsException('Unauthorized');
    if (!data?.roomId) throw new WsException('roomId is required');

    await this.chatService.ensureRoomAccess(data.roomId, user.id);
    client.join(`room:${data.roomId}`);
    return { joined: true, roomId: data.roomId };
  }

  @SubscribeMessage('room:leave')
  handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string },
  ) {
    if (data?.roomId) {
      client.leave(`room:${data.roomId}`);
    }
    return { left: true };
  }

  @SubscribeMessage('message:send')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; content: string },
  ) {
    const user = client.data.user as SocketUser | undefined;
    if (!user) throw new WsException('Unauthorized');
    if (!data?.roomId || !data?.content?.trim()) {
      throw new WsException('roomId and content are required');
    }

    client.join(`room:${data.roomId}`);
    const message = await this.chatService.sendMessage(data.roomId, user.id, data.content);
    return { ok: true, message };
  }

  @SubscribeMessage('typing:start')
  async handleTypingStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string },
  ) {
    const user = client.data.user as SocketUser | undefined;
    if (!user || !data?.roomId) return;
    await this.chatService.ensureRoomAccess(data.roomId, user.id);
    client.to(`room:${data.roomId}`).emit('typing:update', {
      roomId: data.roomId,
      userId: user.id,
      displayName: user.displayName,
      isTyping: true,
    });
  }

  @SubscribeMessage('typing:stop')
  handleTypingStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string },
  ) {
    const user = client.data.user as SocketUser | undefined;
    if (!user || !data?.roomId) return;
    client.to(`room:${data.roomId}`).emit('typing:update', {
      roomId: data.roomId,
      userId: user.id,
      displayName: user.displayName,
      isTyping: false,
    });
  }
}