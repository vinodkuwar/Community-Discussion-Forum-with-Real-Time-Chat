import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';

@Injectable()
export class RealtimeService {
  private server: Server | null = null;
  private readonly onlineSockets = new Map<string, Set<string>>();

  registerServer(server: Server) {
    this.server = server;
  }

  addSocket(userId: string, socketId: string): boolean {
    let set = this.onlineSockets.get(userId);
    const wasOffline = !set || set.size === 0;
    if (!set) {
      set = new Set();
      this.onlineSockets.set(userId, set);
    }
    set.add(socketId);
    return wasOffline;
  }

  removeSocket(userId: string, socketId: string): boolean {
    const set = this.onlineSockets.get(userId);
    if (!set) return true;
    set.delete(socketId);
    if (set.size === 0) {
      this.onlineSockets.delete(userId);
      return true;
    }
    return false;
  }

  getOnlineUserIds(): string[] {
    return Array.from(this.onlineSockets.keys());
  }

  isUserOnline(userId: string): boolean {
    const set = this.onlineSockets.get(userId);
    return !!set && set.size > 0;
  }

  emitToUser(userId: string, event: string, payload: unknown) {
    this.server?.to(`user:${userId}`).emit(event, payload);
  }

  emitToRoom(roomId: string, event: string, payload: unknown) {
    this.server?.to(`room:${roomId}`).emit(event, payload);
  }

  broadcast(event: string, payload: unknown) {
    this.server?.emit(event, payload);
  }
}