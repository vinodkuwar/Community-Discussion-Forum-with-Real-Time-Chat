import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async getOverview(currentUserId?: string) {
    const onlineIds = new Set(this.realtime.getOnlineUserIds());

    const postInclude = {
      author: { select: { id: true, username: true, displayName: true, avatarUrl: true, role: true } },
      category: true,
      tags: { include: { tag: true } },
      _count: { select: { comments: true } },
      ...(currentUserId
        ? {
            votes: { where: { userId: currentUserId }, select: { value: true } },
            bookmarks: { where: { userId: currentUserId }, select: { id: true } },
          }
        : {}),
    };

    const [
      membersCount,
      postsCount,
      commentsCount,
      roomsCount,
      recentPosts,
      popularPosts,
      categories,
      trendingTags,
      activeMembers,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.post.count(),
      this.prisma.comment.count(),
      this.prisma.room.count({ where: { type: 'PUBLIC' } }),
      this.prisma.post.findMany({
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        take: 6,
        include: postInclude,
      }),
      this.prisma.post.findMany({
        orderBy: [{ score: 'desc' }, { viewCount: 'desc' }],
        take: 5,
        include: postInclude,
      }),
      this.prisma.category.findMany({
        include: { _count: { select: { posts: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.tag.findMany({
        include: { _count: { select: { posts: true } } },
        orderBy: { posts: { _count: 'desc' } },
        take: 12,
      }),
      this.prisma.user.findMany({
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
          role: true,
          isOnline: true,
          _count: { select: { posts: true, comments: true } },
        },
        orderBy: [{ isOnline: 'desc' }, { posts: { _count: 'desc' } }],
        take: 8,
      }),
    ]);

    const formatPost = (p: any) => ({
      ...p,
      tags: p.tags.map((pt: any) => pt.tag),
      userVote: p.votes?.[0]?.value ?? 0,
      bookmarked: (p.bookmarks?.length ?? 0) > 0,
      votes: undefined,
      bookmarks: undefined,
    });

    return {
      stats: {
        membersCount,
        postsCount,
        commentsCount,
        roomsCount,
        onlineCount: Math.max(onlineIds.size, activeMembers.filter((m) => m.isOnline).length),
      },
      recentDiscussions: recentPosts.map(formatPost),
      popularPosts: popularPosts.map(formatPost),
      categories,
      trendingTags,
      activeMembers: activeMembers.map((m) => ({
        ...m,
        isOnline: onlineIds.has(m.id) || m.isOnline,
      })),
    };
  }
}