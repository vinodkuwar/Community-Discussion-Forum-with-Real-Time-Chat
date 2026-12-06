'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Flame, PenSquare, Search, Sparkles, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Category, Post, Tag } from '@/lib/types';
import { PostCard } from '@/components/PostCard';

function FeedContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialSearch = searchParams.get('search') || '';
  const initialCategory = searchParams.get('category') || '';
  const initialTag = searchParams.get('tag') || '';
  const initialSort = searchParams.get('sort') === 'popular' ? 'popular' : 'newest';

  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [tag, setTag] = useState(initialTag);
  const [sort, setSort] = useState<'newest' | 'popular'>(initialSort);
  const [page, setPage] = useState(1);

  const [posts, setPosts] = useState<Post[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSearch(searchParams.get('search') || '');
    setCategory(searchParams.get('category') || '');
    setTag(searchParams.get('tag') || '');
    setSort(searchParams.get('sort') === 'popular' ? 'popular' : 'newest');
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    Promise.all([apiFetch<Category[]>('/categories'), apiFetch<Tag[]>('/tags?limit=15')])
      .then(([cats, tgs]) => {
        setCategories(cats);
        setTags(tgs);
      })
      .catch(() => {});
  }, []);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (category) qs.set('category', category);
      if (tag) qs.set('tag', tag);
      qs.set('sort', sort);
      qs.set('page', String(page));
      qs.set('limit', '12');

      const res = await apiFetch<{
        items: Post[];
        total: number;
        totalPages: number;
      }>(`/posts?${qs.toString()}`);
      setPosts(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [search, category, tag, sort, page]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const applyFilters = (next: {
    search?: string;
    category?: string;
    tag?: string;
    sort?: 'newest' | 'popular';
  }) => {
    const qs = new URLSearchParams();
    const s = next.search !== undefined ? next.search : search;
    const c = next.category !== undefined ? next.category : category;
    const t = next.tag !== undefined ? next.tag : tag;
    const so = next.sort !== undefined ? next.sort : sort;
    if (s.trim()) qs.set('search', s.trim());
    if (c) qs.set('category', c);
    if (t) qs.set('tag', t);
    if (so === 'popular') qs.set('sort', 'popular');
    router.push(`/feed${qs.toString() ? `?${qs.toString()}` : ''}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Discussion Feed</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total} {total === 1 ? 'thread' : 'threads'} matching your filters
          </p>
        </div>
        <Link
          href="/posts/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 shadow-sm"
        >
          <PenSquare className="w-4 h-4" />
          <span>New Discussion</span>
        </Link>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyFilters({ search });
            }}
            className="flex-1 flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or body..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Search
            </button>
          </form>

          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => applyFilters({ sort: 'newest' })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                sort === 'newest' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Newest
            </button>
            <button
              type="button"
              onClick={() => applyFilters({ sort: 'popular' })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                sort === 'popular' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Flame className="w-3.5 h-3.5" /> Popular
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyFilters({ category: '' })}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              !category
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => applyFilters({ category: cat.slug })}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                category === cat.slug
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Active Tag / Search clear */}
        {(tag || search) && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {tag && (
              <button
                type="button"
                onClick={() => applyFilters({ tag: '' })}
                className="inline-flex items-center gap-1 rounded-lg bg-brand-50 border border-brand-200 px-2.5 py-1 text-xs font-medium text-brand-700"
              >
                <span>Tag: #{tag}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {search && (
              <button
                type="button"
                onClick={() => applyFilters({ search: '' })}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                <span>Search: &ldquo;{search}&rdquo;</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {tags.length > 0 && !tag && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
            <span className="text-xs text-slate-400 mr-1">Tags:</span>
            {tags.slice(0, 10).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => applyFilters({ tag: t.slug })}
                className="rounded-md bg-slate-50 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-brand-300 hover:text-brand-700"
              >
                #{t.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Posts List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-800">No matching discussions found</p>
          <p className="text-sm text-slate-500 mt-1">
            Try clearing your filters or create a new post to start the conversation.
          </p>
          <Link
            href="/posts/new"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <PenSquare className="w-4 h-4" /> Create Post
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm text-slate-600 px-2">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

export default function FeedPage() {
  return (
    <Suspense fallback={<div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />}>
      <FeedContent />
    </Suspense>
  );
}