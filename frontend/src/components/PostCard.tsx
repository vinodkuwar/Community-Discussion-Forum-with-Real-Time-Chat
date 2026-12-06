'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowBigDown, ArrowBigUp, Bookmark, Eye, MessageSquare, Pin } from 'lucide-react';
import { Post } from '@/lib/types';
import { apiFetch, formatRelativeTime } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export function PostCard({
  post,
  onVoteUpdated,
  onBookmarkUpdated,
}: {
  post: Post;
  onVoteUpdated?: (postId: string, score: number, userVote: number) => void;
  onBookmarkUpdated?: (postId: string, bookmarked: boolean) => void;
}) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const [score, setScore] = useState(post.score);
  const [userVote, setUserVote] = useState(post.userVote ?? 0);
  const [bookmarked, setBookmarked] = useState(post.bookmarked ?? false);
  const [voting, setVoting] = useState(false);

  const handleVote = async (value: 1 | -1) => {
    if (!user) {
      showToast('Please sign in to vote on posts', 'info');
      router.push('/login');
      return;
    }
    if (voting) return;
    setVoting(true);
    try {
      const res = await apiFetch<{ score: number; userVote: number }>(`/posts/${post.id}/vote`, {
        method: 'POST',
        body: JSON.stringify({ value }),
      });
      setScore(res.score);
      setUserVote(res.userVote);
      onVoteUpdated?.(post.id, res.score, res.userVote);
    } catch (err: any) {
      showToast(err.message || 'Failed to record vote', 'error');
    } finally {
      setVoting(false);
    }
  };

  const handleBookmark = async () => {
    if (!user) {
      showToast('Please sign in to bookmark posts', 'info');
      router.push('/login');
      return;
    }
    try {
      const res = await apiFetch<{ bookmarked: boolean }>(`/posts/${post.id}/bookmark`, {
        method: 'POST',
      });
      setBookmarked(res.bookmarked);
      onBookmarkUpdated?.(post.id, res.bookmarked);
      showToast(res.bookmarked ? 'Saved to bookmarks' : 'Removed from bookmarks', 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to update bookmark', 'error');
    }
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm hover:border-slate-300 transition-all flex gap-3 sm:gap-4">
      <div className="flex flex-col items-center gap-0.5 shrink-0 pt-0.5">
        <button
          type="button"
          onClick={() => handleVote(1)}
          disabled={voting}
          className={`p-1.5 rounded-lg transition-colors ${
            userVote === 1
              ? 'bg-brand-50 text-brand-600'
              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
          }`}
          aria-label="Upvote post"
        >
          <ArrowBigUp className={`w-5 h-5 ${userVote === 1 ? 'fill-current' : ''}`} />
        </button>
        <span
          className={`text-sm font-bold tabular-nums ${
            userVote === 1
              ? 'text-brand-600'
              : userVote === -1
                ? 'text-rose-600'
                : 'text-slate-700'
          }`}
        >
          {score}
        </span>
        <button
          type="button"
          onClick={() => handleVote(-1)}
          disabled={voting}
          className={`p-1.5 rounded-lg transition-colors ${
            userVote === -1
              ? 'bg-rose-50 text-rose-600'
              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
          }`}
          aria-label="Downvote post"
        >
          <ArrowBigDown className={`w-5 h-5 ${userVote === -1 ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-1.5">
          {post.isPinned && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
              <Pin className="w-3 h-3" /> Pinned
            </span>
          )}
          <Link
            href={`/feed?category=${post.category.slug}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-200 transition-colors"
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: post.category.color || '#4f46e5' }}
            />
            {post.category.name}
          </Link>
          <span className="text-xs text-slate-400">•</span>
          <Link
            href={`/users/${post.author.username}`}
            className="text-xs font-medium text-slate-600 hover:text-brand-600"
          >
            {post.author.displayName}
          </Link>
          {post.author.role !== 'MEMBER' && (
            <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-brand-50 text-brand-700">
              {post.author.role}
            </span>
          )}
          <span className="text-xs text-slate-400">{formatRelativeTime(post.createdAt)}</span>
        </div>

        <Link href={`/posts/${post.id}`} className="block group">
          <h3 className="text-base sm:text-lg font-semibold text-slate-900 group-hover:text-brand-600 transition-colors line-clamp-2">
            {post.title}
          </h3>
          <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">
            {post.content}
          </p>
        </Link>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {post.tags.map((tag) => (
              <Link
                key={tag.id}
                href={`/feed?tag=${tag.slug}`}
                className="rounded-lg bg-slate-50 border border-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600 hover:border-brand-300 hover:text-brand-700 transition-colors"
              >
                #{tag.name}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <Link
              href={`/posts/${post.id}`}
              className="inline-flex items-center gap-1 hover:text-brand-600"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{post._count?.comments ?? 0} comments</span>
            </Link>
            <span className="inline-flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" />
              <span>{post.viewCount}</span>
            </span>
            <button
              type="button"
              onClick={handleBookmark}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition-colors ${
                bookmarked
                  ? 'bg-brand-50 text-brand-600 font-semibold'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
              }`}
              aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark post'}
            >
              <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-current' : ''}`} />
              <span className="hidden sm:inline">{bookmarked ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}