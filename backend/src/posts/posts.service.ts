import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto, UpdatePostDto } from './dto/post.dto';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(params: {
    search?: string;
    category?: string;
    tag?: string;
    sort?: 'newest' | 'popular';
    authorId?: string;
    page?: number;
    limit?: number;
    currentUserId?: string;
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(50, Math.max(1, params.limit || 15));
    const skip = (page - 1) * limit;

    const where: Prisma.PostWhereInput = {};
    if (params.category) {
      where.category = { OR: [{ id: params.category }, { slug: params.category }] };
    }
    if (params.tag) {
      where.tags = { some: { tag: { OR: [{ slug: params.tag }, { name: params.tag }] } } };
    }
    if (params.authorId) {
      where.authorId = params.authorId;
    }
    if (params.search && params.search.trim()) {
      const q = params.search.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { content: { contains: q, mode: 'insensitive' } },
      ];
    }

    const orderBy: Prisma.PostOrderByWithRelationInput[] =
      params.sort === 'popular'
        ? [{ isPinned: 'desc' }, { score: 'desc' }, { createdAt: 'desc' }]
        : [{ isPinned: 'desc' }, { createdAt: 'desc' }];

    const [total, rows] = await Promise.all([
      this.prisma.post.count({ where }),
      this.prisma.post.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          author: {
            select: { id: true, username: true, displayName: true, avatarUrl: true, role: true },
          },
          category: true,
          tags: { include: { tag: true } },
          _count: { select: { comments: true } },
          ...(params.currentUserId
            ? {
                votes: { where: { userId: params.currentUserId }, select: { value: true } },
                bookmarks: { where: { userId: params.currentUserId }, select: { id: true } },
              }
            : {}),
        },
      }),
    ]);

    const items = rows.map((p: any) => ({
      ...p,
      tags: p.tags.map((pt: any) => pt.tag),
      userVote: p.votes?.[0]?.value ?? 0,
      bookmarked: (p.bookmarks?.length ?? 0) > 0,
      votes: undefined,
      bookmarks: undefined,
    }));

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async listBookmarks(userId: string) {
    const rows = await this.prisma.bookmark.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        post: {
          include: {
            author: {
              select: { id: true, username: true, displayName: true, avatarUrl: true, role: true },
            },
            category: true,
            tags: { include: { tag: true } },
            _count: { select: { comments: true } },
            votes: { where: { userId }, select: { value: true } },
          },
        },
      },
    });

    return rows.map((b: any) => ({
      ...b.post,
      tags: b.post.tags.map((pt: any) => pt.tag),
      userVote: b.post.votes?.[0]?.value ?? 0,
      bookmarked: true,
      votes: undefined,
    }));
  }

  async getById(id: string, currentUserId?: string) {
    const post = await this.prisma.post.findUnique({
      where: { id },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, role: true, bio: true },
        },
        category: true,
        tags: { include: { tag: true } },
        _count: { select: { comments: true } },
        ...(currentUserId
          ? {
              votes: { where: { userId: currentUserId }, select: { value: true } },
              bookmarks: { where: { userId: currentUserId }, select: { id: true } },
            }
          : {}),
      },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    await this.prisma.post.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
    });

    const comments = await this.prisma.comment.findMany({
      where: { postId: id },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, role: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return {
      ...post,
      viewCount: post.viewCount + 1,
      tags: post.tags.map((pt) => pt.tag),
      userVote: (post as any).votes?.[0]?.value ?? 0,
      bookmarked: ((post as any).bookmarks?.length ?? 0) > 0,
      votes: undefined,
      bookmarks: undefined,
      comments,
    };
  }

  async create(userId: string, dto: CreatePostDto) {
    const category = await this.prisma.category.findUnique({ where: { id: dto.categoryId } });
    if (!category) {
      throw new NotFoundException('Selected category does not exist');
    }

    const baseSlug = slugify(dto.title) || 'discussion';
    const uniqueSlug = `${baseSlug}-${Date.now().toString(36)}`;
    const tagIds = await this.resolveTagIds(dto.tags || []);

    const post = await this.prisma.post.create({
      data: {
        title: dto.title.trim(),
        slug: uniqueSlug,
        content: dto.content.trim(),
        authorId: userId,
        categoryId: category.id,
        tags: {
          create: tagIds.map((tagId) => ({ tagId })),
        },
      },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, role: true },
        },
        category: true,
        tags: { include: { tag: true } },
        _count: { select: { comments: true } },
      },
    });

    return {
      ...post,
      tags: post.tags.map((pt) => pt.tag),
      userVote: 0,
      bookmarked: false,
    };
  }

  async update(id: string, userId: string, userRole: Role, dto: UpdatePostDto) {
    const existing = await this.prisma.post.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Post not found');
    }
    if (existing.authorId !== userId && userRole !== Role.ADMIN && userRole !== Role.MOD) {
      throw new ForbiddenException('You can only edit your own posts');
    }

    if (dto.categoryId) {
      const cat = await this.prisma.category.findUnique({ where: { id: dto.categoryId } });
      if (!cat) throw new NotFoundException('Category not found');
    }

    let tagOps: Prisma.PostUpdateInput['tags'] = undefined;
    if (dto.tags !== undefined) {
      const tagIds = await this.resolveTagIds(dto.tags);
      tagOps = {
        deleteMany: {},
        create: tagIds.map((tagId) => ({ tagId })),
      };
    }

    const updated = await this.prisma.post.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.content !== undefined ? { content: dto.content.trim() } : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        ...(tagOps ? { tags: tagOps } : {}),
      },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, role: true },
        },
        category: true,
        tags: { include: { tag: true } },
        _count: { select: { comments: true } },
      },
    });

    return {
      ...updated,
      tags: updated.tags.map((pt) => pt.tag),
    };
  }

  async moderatePost(id: string, data: { isPinned?: boolean; isLocked?: boolean }) {
    const existing = await this.prisma.post.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Post not found');
    }
    return this.prisma.post.update({
      where: { id },
      data: {
        ...(typeof data.isPinned === 'boolean' ? { isPinned: data.isPinned } : {}),
        ...(typeof data.isLocked === 'boolean' ? { isLocked: data.isLocked } : {}),
      },
      select: { id: true, isPinned: true, isLocked: true },
    });
  }

  async delete(id: string, userId: string, userRole: Role) {
    const existing = await this.prisma.post.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Post not found');
    }
    if (existing.authorId !== userId && userRole !== Role.ADMIN && userRole !== Role.MOD) {
      throw new ForbiddenException('You can only delete your own posts');
    }
    await this.prisma.post.delete({ where: { id } });
    return { success: true };
  }

  async vote(postId: string, userId: string, value: number) {
    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post) {
      throw new NotFoundException('Post not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.vote.findUnique({
        where: { userId_postId: { userId, postId } },
      });

      let finalValue = value;
      if (value === 0 || (existing && existing.value === value)) {
        if (existing) {
          await tx.vote.delete({ where: { id: existing.id } });
        }
        finalValue = 0;
      } else if (existing) {
        await tx.vote.update({
          where: { id: existing.id },
          data: { value },
        });
      } else {
        await tx.vote.create({
          data: { userId, postId, value },
        });
      }

      const agg = await tx.vote.aggregate({
        where: { postId },
        _sum: { value: true },
      });
      const score = agg._sum.value ?? 0;

      await tx.post.update({
        where: { id: postId },
        data: { score },
      });

      return { postId, score, userVote: finalValue };
    });
  }

  async toggleBookmark(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const existing = await this.prisma.bookmark.findUnique({
      where: { userId_postId: { userId, postId } },
    });

    if (existing) {
      await this.prisma.bookmark.delete({ where: { id: existing.id } });
      return { postId, bookmarked: false };
    }

    await this.prisma.bookmark.create({
      data: { userId, postId },
    });
    return { postId, bookmarked: true };
  }

  private async resolveTagIds(rawTags: string[]): Promise<string[]> {
    const cleaned = Array.from(
      new Set(
        rawTags
          .map((t) => slugify(t))
          .filter((t) => t.length >= 2 && t.length <= 30),
      ),
    ).slice(0, 6);

    const ids: string[] = [];
    for (const slug of cleaned) {
      const tag = await this.prisma.tag.upsert({
        where: { slug },
        update: {},
        create: { name: slug, slug },
      });
      ids.push(tag.id);
    }
    return ids;
  }
}