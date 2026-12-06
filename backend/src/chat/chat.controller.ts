import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ChatService } from './chat.service';
import { CreateRoomDto, SendMessageDto, StartDmDto } from './dto/chat.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('rooms')
  listRooms(@CurrentUser() user: AuthUser) {
    return this.chatService.listRoomsForUser(user.id);
  }

  @Post('rooms')
  createRoom(@CurrentUser() user: AuthUser, @Body() dto: CreateRoomDto) {
    return this.chatService.createPublicRoom(user.id, dto);
  }

  @Post('rooms/:roomId/join')
  async joinRoom(@CurrentUser() user: AuthUser, @Param('roomId') roomId: string) {
    await this.chatService.ensureRoomAccess(roomId, user.id);
    return { success: true, roomId };
  }

  @Post('dm')
  startDm(@CurrentUser() user: AuthUser, @Body() dto: StartDmDto) {
    return this.chatService.startDm(user.id, dto.targetUserId);
  }

  @Get('rooms/:roomId/messages')
  getMessages(
    @CurrentUser() user: AuthUser,
    @Param('roomId') roomId: string,
    @Query('limit') limit?: string,
  ) {
    return this.chatService.getMessages(roomId, user.id, limit ? parseInt(limit, 10) : 60);
  }

  @Post('rooms/:roomId/messages')
  sendMessage(
    @CurrentUser() user: AuthUser,
    @Param('roomId') roomId: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.chatService.sendMessage(roomId, user.id, dto.content);
  }
}