import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);
  private readonly meilisearchUrl: string | undefined;
  private readonly meilisearchKey: string | undefined;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.meilisearchUrl = config.get<string>('MEILISEARCH_URL')?.trim() || undefined;
    this.meilisearchKey = config.get<string>('MEILISEARCH_API_KEY')?.trim() || undefined;
  }

  async search(query: string) {
    const q = (query || '').trim();
    if (!q) {
      return { engine: 'postgres', posts: [], categories: [], tags: [] };
    }

    // Optional Meilisearch integration with automatic PostgreSQL fallback
    if (this.meilisearchUrl) {
      try {
        const res = await fetch(`${this.meilisearchUrl}/indexes/posts/search`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(this.meilisearchKey ? { Authorization: `Bearer ${this.meilisearchKey}` } : {}),
          },
          body: JSON.stringify({ q, limit: 15 }),
        });
        if (res.ok) {
          const data = (await res.json()) as { hits?: Array<{ id: string }> };
          const postIds = (data.hits || []).map((h) => h.id);
          const [posts, categories, tags] = await Promise.all([
            postIds.length
              ? this.prisma.post.findMany({
                  where: { id: { in: postIds } },
                  include: {
                    author: { select: { id: true, username: true, displayName: true, avatarUrl: true, role: true } },
                    category: true,
                    tags: { include: { tag: true } },
                    _count: { select: { comments: true } },
                  },
                })
              : Promise.resolve([]),
            this.searchCategories(q),
            this.searchTags(q),
          ]);
          return {
            engine: 'meilisearch',
            posts: posts.map((p) => ({ ...p, tags: p.tags.map((pt) => pt.tag) })),
            categories,
            tags,
          };
        }
      } catch (err) {
        this.logger.warn(`Meilisearch unavailable, falling back to PostgreSQL search: ${(err as Error).message}`);
      }
    }

    const [posts, categories, tags] = await Promise.all([
      this.prisma.post.findMany({
        where: {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { content: { contains: q, mode: 'insensitive' } },
            { tags: { some: { tag: { name: { contains: q, mode: 'insensitive' } } } } },
            { category: { name: { contains: q, mode: 'insensitive' } } },
          ],
        },
        include: {
          author: { select: { id: true, username: true, displayName: true, avatarUrl: true, role: true } },
          category: true,
          tags: { include: { tag: true } },
          _count: { select: { comments: true } },
        },
        orderBy: [{ score: 'desc' }, { createdAt: 'desc' }],
        take: 20,
      }),
      this.searchCategories(q),
      this.searchTags(q),
    ]);

    return {
      engine: 'postgres',
      posts: posts.map((p) => ({ ...p, tags: p.tags.map((pt) => pt.tag) })),
      categories,
      tags,
    };
  }

  private searchCategories(q: string) {
    return this.prisma.category.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
        ],
      },
      include: { _count: { select: { posts: true } } },
      take: 10,
    });
  }

  private searchTags(q: string) {
    return this.prisma.tag.findMany({
      where: { name: { contains: q, mode: 'insensitive' } },
      include: { _count: { select: { posts: true } } },
      take: 15,
    });
  }
}