import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { FlagStatus, Role } from '@prisma/client';
import { ModerationService } from './moderation.service';
import { CreateFlagDto, ReviewFlagDto } from './dto/moderation.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('moderation')
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  @Post('flags')
  createFlag(@CurrentUser() user: AuthUser, @Body() dto: CreateFlagDto) {
    return this.moderationService.createFlag(user.id, dto);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MOD)
  @Get('flags')
  listFlags(@Query('status') status?: FlagStatus) {
    return this.moderationService.listFlags(status);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MOD)
  @Patch('flags/:id')
  reviewFlag(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: ReviewFlagDto,
  ) {
    return this.moderationService.reviewFlag(id, user.id, dto);
  }
}