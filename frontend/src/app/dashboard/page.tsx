'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Flame,
  FolderKanban,
  Hash,
  MessageSquare,
  PenSquare,
  TrendingUp,
  Users,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { DashboardOverview } from '@/lib/types';
import { PostCard } from '@/components/PostCard';
import { useSocket } from '@/context/SocketContext';

export default function DashboardPage() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { onlineUserIds } = useSocket();

  useEffect(() => {
    setLoading(true);
    apiFetch<DashboardOverview>('/dashboard')
      .then(setData)
      .catch((err) => setError(err.message || 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-w-0 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-700">
        {error || 'Unable to load community dashboard.'}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Community Overview</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track recent discussions, trending topics, and active members.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/chat"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 shadow-sm"
          >
            <MessageSquare className="w-4 h-4 text-emerald-600" />
            <span>Open Live Chat</span>
          </Link>
          <Link
            href="/posts/new"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 shadow-sm"
          >
            <PenSquare className="w-4 h-4" />
            <span>Create Post</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Members</span>
            <Users className="w-4 h-4 text-brand-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{data.stats.membersCount}</div>
          <div className="mt-1 text-xs text-emerald-600 font-medium">
            {Math.max(data.stats.onlineCount, onlineUserIds.length)} online now
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Discussions</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{data.stats.postsCount}</div>
          <div className="mt-1 text-xs text-slate-400">Across {data.categories.length} categories</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Replies</span>
            <MessageSquare className="w-4 h-4 text-sky-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{data.stats.commentsCount}</div>
          <div className="mt-1 text-xs text-slate-400">Nested thread replies</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Chat Channels</span>
            <Hash className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{data.stats.roomsCount}</div>
          <div className="mt-1 text-xs text-slate-400">Live Socket.IO rooms</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Main Column: Recent & Popular */}
        <div className="xl:col-span-2 min-w-0 space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Flame className="w-5 h-5 text-brand-600" />
                Recent Discussions
              </h2>
              <Link href="/feed" className="text-sm font-medium text-brand-600 hover:text-brand-700">
                View all →
              </Link>
            </div>
            {data.recentDiscussions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500 text-sm">
                No discussions yet. Start the first thread!
              </div>
            ) : (
              <div className="space-y-3">
                {data.recentDiscussions.map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-600" />
                Popular Posts
              </h2>
              <Link
                href="/feed?sort=popular"
                className="text-sm font-medium text-brand-600 hover:text-brand-700"
              >
                Top ranked →
              </Link>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-sm">
              {data.popularPosts.map((post) => (
                <Link
                  key={post.id}
                  href={`/posts/${post.id}`}
                  className="flex items-center justify-between gap-4 p-4 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{post.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      by {post.author.displayName} • {post.category.name}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="inline-flex items-center rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
                      {post.score} pts
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* Right Widgets */}
        <div className="min-w-0 space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 mb-3">
              <FolderKanban className="w-4 h-4 text-brand-600" />
              Categories
            </h2>
            <div className="space-y-2">
              {data.categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/feed?category=${cat.slug}`}
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-slate-50 transition-colors"
                >
                  <span className="flex items-center gap-2.5 font-medium text-slate-700">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: cat.color || '#4f46e5' }}
                    />
                    {cat.name}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">
                    {cat._count?.posts ?? 0}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 mb-3">
              <Hash className="w-4 h-4 text-brand-600" />
              Trending Tags
            </h2>
            <div className="flex flex-wrap gap-2">
              {data.trendingTags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/feed?tag=${tag.slug}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700"
                >
                  <span>#{tag.name}</span>
                  <span className="text-slate-400">{tag._count?.posts ?? 0}</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 mb-3">
              <Users className="w-4 h-4 text-emerald-600" />
              Active Members
            </h2>
            <div className="space-y-2.5">
              {data.activeMembers.map((member) => {
                const liveOnline = onlineUserIds.includes(member.id) || member.isOnline;
                return (
                  <Link
                    key={member.id}
                    href={`/users/${member.username}`}
                    className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative">
                        <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 font-semibold text-xs flex items-center justify-center">
                          {member.displayName.charAt(0).toUpperCase()}
                        </div>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                            liveOnline ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800 truncate">
                          {member.displayName}
                        </p>
                        <p className="text-xs text-slate-400 truncate">@{member.username}</p>
                      </div>
                    </div>
                    <span className="text-xs text-slate-400 shrink-0">
                      {member._count?.posts ?? 0} posts
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}