import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { IsBoolean, IsOptional } from 'class-validator';
import { PostsService } from './posts.service';
import { CreatePostDto, UpdatePostDto, VotePostDto } from './dto/post.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

class ModeratePostDto {
  @IsOptional()
  @IsBoolean()
  isPinned?: boolean;

  @IsOptional()
  @IsBoolean()
  isLocked?: boolean;
}

@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  list(
    @CurrentUser() user: AuthUser | undefined,
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('tag') tag?: string,
    @Query('sort') sort?: 'newest' | 'popular',
    @Query('authorId') authorId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.postsService.list({
      search,
      category,
      tag,
      sort: sort === 'popular' ? 'popular' : 'newest',
      authorId,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 15,
      currentUserId: user?.id,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get('bookmarks/me')
  listBookmarks(@CurrentUser() user: AuthUser) {
    return this.postsService.listBookmarks(user.id);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get(':id')
  getById(@Param('id') id: string, @CurrentUser() user: AuthUser | undefined) {
    return this.postsService.getById(id, user?.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreatePostDto) {
    return this.postsService.create(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id') id: string, @CurrentUser() user: AuthUser, @Body() dto: UpdatePostDto) {
    return this.postsService.update(id, user.id, user.role as Role, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MOD)
  @Patch(':id/moderate')
  moderate(@Param('id') id: string, @Body() dto: ModeratePostDto) {
    return this.postsService.moderatePost(id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  delete(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.postsService.delete(id, user.id, user.role as Role);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/vote')
  vote(@Param('id') id: string, @CurrentUser() user: AuthUser, @Body() dto: VotePostDto) {
    return this.postsService.vote(id, user.id, dto.value);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/bookmark')
  toggleBookmark(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.postsService.toggleBookmark(id, user.id);
  }
}