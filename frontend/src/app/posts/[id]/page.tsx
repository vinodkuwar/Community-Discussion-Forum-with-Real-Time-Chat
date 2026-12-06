'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowBigDown,
  ArrowBigUp,
  ArrowLeft,
  Bookmark,
  Edit3,
  Flag,
  MessageSquare,
  Pin,
  Reply,
  Send,
  Trash2,
} from 'lucide-react';
import { apiFetch, formatRelativeTime } from '@/lib/api';
import { CommentItem, Post } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

type CommentNode = CommentItem & { children: CommentNode[] };

export default function PostDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Edit post state
  const [editingPost, setEditingPost] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  // New comment state
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // Reply / Edit comment state
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');

  // Report modal state
  const [reportTarget, setReportTarget] = useState<{ postId?: string; commentId?: string } | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');

  const loadPost = useCallback(async () => {
    try {
      const data = await apiFetch<Post>(`/posts/${id}`);
      setPost(data);
      setEditTitle(data.title);
      setEditContent(data.content);
    } catch (err: any) {
      setError(err.message || 'Post not found');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadPost();
  }, [loadPost]);

  const commentTree = useMemo(() => {
    const list = post?.comments || [];
    const map = new Map<string, CommentNode>();
    const roots: CommentNode[] = [];
    for (const c of list) {
      map.set(c.id, { ...c, children: [] });
    }
    for (const node of map.values()) {
      if (node.parentId && map.has(node.parentId)) {
        map.get(node.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }
    return roots;
  }, [post?.comments]);

  const handleBookmark = async () => {
    if (!user) {
      showToast('Please sign in to bookmark posts', 'info');
      router.push('/login');
      return;
    }
    if (!post) return;
    try {
      const res = await apiFetch<{ bookmarked: boolean }>(`/posts/${post.id}/bookmark`, { method: 'POST' });
      setPost({ ...post, bookmarked: res.bookmarked });
      showToast(res.bookmarked ? 'Saved to bookmarks' : 'Removed from bookmarks', 'info');
    } catch (err: any) {
      showToast(err.message || 'Bookmark failed', 'error');
    }
  };

  const handleTogglePin = async () => {
    if (!post) return;
    try {
      const res = await apiFetch<{ isPinned: boolean }>(`/posts/${post.id}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({ isPinned: !post.isPinned }),
      });
      setPost({ ...post, isPinned: res.isPinned });
      showToast(res.isPinned ? 'Post pinned' : 'Post unpinned', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update pin status', 'error');
    }
  };

  const handleVote = async (value: 1 | -1) => {
    if (!user) {
      showToast('Please sign in to vote', 'info');
      router.push('/login');
      return;
    }
    if (!post) return;
    try {
      const res = await apiFetch<{ score: number; userVote: number }>(`/posts/${post.id}/vote`, {
        method: 'POST',
        body: JSON.stringify({ value }),
      });
      setPost({ ...post, score: res.score, userVote: res.userVote });
    } catch (err: any) {
      showToast(err.message || 'Vote failed', 'error');
    }
  };

  const handleUpdatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post) return;
    try {
      const updated = await apiFetch<Post>(`/posts/${post.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: editTitle, content: editContent }),
      });
      setPost({ ...post, title: updated.title, content: updated.content });
      setEditingPost(false);
      showToast('Post updated', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update post', 'error');
    }
  };

  const handleDeletePost = async () => {
    if (!post || !window.confirm('Are you sure you want to delete this post?')) return;
    try {
      await apiFetch(`/posts/${post.id}`, { method: 'DELETE' });
      showToast('Post deleted', 'info');
      router.push('/feed');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete post', 'error');
    }
  };

  const handleCreateComment = async (e: React.FormEvent, parentId?: string) => {
    e.preventDefault();
    if (!user) {
      router.push('/login');
      return;
    }
    if (!post) return;
    const text = (parentId ? replyText : commentText).trim();
    if (!text) return;

    setSubmittingComment(true);
    try {
      const created = await apiFetch<CommentItem>(`/posts/${post.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: text, ...(parentId ? { parentId } : {}) }),
      });
      setPost({
        ...post,
        comments: [...(post.comments || []), created],
      });
      if (parentId) {
        setReplyToId(null);
        setReplyText('');
      } else {
        setCommentText('');
      }
      showToast('Reply posted', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to post comment', 'error');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleEditComment = async (commentId: string) => {
    if (!post || !editingCommentText.trim()) return;
    try {
      const updated = await apiFetch<CommentItem>(`/comments/${commentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ content: editingCommentText }),
      });
      setPost({
        ...post,
        comments: (post.comments || []).map((c) => (c.id === commentId ? updated : c)),
      });
      setEditingCommentId(null);
      showToast('Comment updated', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update comment', 'error');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!post || !window.confirm('Delete this comment?')) return;
    try {
      await apiFetch(`/comments/${commentId}`, { method: 'DELETE' });
      setPost({
        ...post,
        comments: (post.comments || []).filter((c) => c.id !== commentId && c.parentId !== commentId),
      });
      showToast('Comment deleted', 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete comment', 'error');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || !reportReason.trim()) return;
    try {
      await apiFetch('/moderation/flags', {
        method: 'POST',
        body: JSON.stringify({
          ...reportTarget,
          reason: reportReason.trim(),
          details: reportDetails.trim() || undefined,
        }),
      });
      setReportTarget(null);
      setReportReason('');
      setReportDetails('');
      showToast('Report submitted for moderator review', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to submit report', 'error');
    }
  };

  const renderComment = (node: CommentNode, depth = 0) => {
    const canModify =
      user && (user.id === node.authorId || user.role === 'ADMIN' || user.role === 'MOD');

    return (
      <div
        key={node.id}
        className={`${depth > 0 ? 'ml-4 sm:ml-8 pl-4 border-l-2 border-slate-200' : ''} mt-4`}
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Link
                href={`/users/${node.author.username}`}
                className="text-sm font-semibold text-slate-900 hover:text-brand-600"
              >
                {node.author.displayName}
              </Link>
              <span className="text-xs text-slate-400">@{node.author.username}</span>
              <span className="text-xs text-slate-400">• {formatRelativeTime(node.createdAt)}</span>
            </div>

            <div className="flex items-center gap-1">
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setReplyToId(replyToId === node.id ? null : node.id);
                    setReplyText('');
                  }}
                  className="p-1.5 rounded-lg text-xs text-slate-500 hover:bg-slate-100 hover:text-brand-600 inline-flex items-center gap-1"
                >
                  <Reply className="w-3.5 h-3.5" /> Reply
                </button>
              )}
              {canModify && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCommentId(node.id);
                      setEditingCommentText(node.content);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    aria-label="Edit comment"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteComment(node.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete comment"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              {user && (
                <button
                  type="button"
                  onClick={() => setReportTarget({ commentId: node.id })}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-amber-50 hover:text-amber-600"
                  title="Report comment"
                >
                  <Flag className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {editingCommentId === node.id ? (
            <div className="mt-3 space-y-2">
              <textarea
                rows={3}
                value={editingCommentText}
                onChange={(e) => setEditingCommentText(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
              />
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setEditingCommentId(null)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleEditComment(node.id)}
                  className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
              {node.content}
            </p>
          )}

          {replyToId === node.id && (
            <form onSubmit={(e) => handleCreateComment(e, node.id)} className="mt-3 space-y-2">
              <textarea
                rows={2}
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={`Reply to ${node.author.displayName}...`}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReplyToId(null)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingComment}
                  className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Post Reply
                </button>
              </div>
            </form>
          )}
        </div>

        {node.children.map((child) => renderComment(child, depth + 1))}
      </div>
    );
  };

  if (loading) {
    return <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (error || !post) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-700">
        {error || 'Post not found.'}
      </div>
    );
  }

  const canModifyPost =
    user && (user.id === post.authorId || user.role === 'ADMIN' || user.role === 'MOD');

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link
        href="/feed"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to discussions</span>
      </Link>

      {/* Main Post Card */}
      <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
        <div className="flex gap-4">
          <div className="flex flex-col items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleVote(1)}
              className={`p-2 rounded-xl transition-colors ${
                post.userVote === 1
                  ? 'bg-brand-50 text-brand-600'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
              }`}
              aria-label="Upvote"
            >
              <ArrowBigUp className={`w-6 h-6 ${post.userVote === 1 ? 'fill-current' : ''}`} />
            </button>
            <span className="text-base font-bold text-slate-800">{post.score}</span>
            <button
              type="button"
              onClick={() => handleVote(-1)}
              className={`p-2 rounded-xl transition-colors ${
                post.userVote === -1
                  ? 'bg-rose-50 text-rose-600'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
              }`}
              aria-label="Downvote"
            >
              <ArrowBigDown className={`w-6 h-6 ${post.userVote === -1 ? 'fill-current' : ''}`} />
            </button>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: post.category.color || '#4f46e5' }}
                  />
                  {post.category.name}
                </span>
                <Link
                  href={`/users/${post.author.username}`}
                  className="font-semibold text-slate-700 hover:text-brand-600"
                >
                  {post.author.displayName} (@{post.author.username})
                </Link>
                <span className="text-slate-400">• {formatRelativeTime(post.createdAt)}</span>
              </div>

              <div className="flex items-center gap-1.5">
                {user && (user.role === 'ADMIN' || user.role === 'MOD') && (
                  <button
                    type="button"
                    onClick={handleTogglePin}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      post.isPinned
                        ? 'border-amber-300 bg-amber-50 text-amber-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" /> {post.isPinned ? 'Unpin' : 'Pin'}
                  </button>
                )}
                {user && (
                  <button
                    type="button"
                    onClick={handleBookmark}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      post.bookmarked
                        ? 'border-brand-300 bg-brand-50 text-brand-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${post.bookmarked ? 'fill-current' : ''}`} />
                    {post.bookmarked ? 'Saved' : 'Save'}
                  </button>
                )}
                {canModifyPost && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditingPost(!editingPost)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={handleDeletePost}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </>
                )}
                {user && (
                  <button
                    type="button"
                    onClick={() => setReportTarget({ postId: post.id })}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                  >
                    <Flag className="w-3.5 h-3.5" /> Report
                  </button>
                )}
              </div>
            </div>

            {editingPost ? (
              <form onSubmit={handleUpdatePost} className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-base font-semibold focus:border-brand-500 focus:outline-none"
                />
                <textarea
                  rows={6}
                  required
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingPost(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
                  {post.title}
                </h1>
                <div className="mt-4 text-slate-700 whitespace-pre-wrap leading-relaxed text-[15px]">
                  {post.content}
                </div>
                {post.tags.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {post.tags.map((t) => (
                      <Link
                        key={t.id}
                        href={`/feed?tag=${t.slug}`}
                        className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-brand-300"
                      >
                        #{t.name}
                      </Link>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </article>

      {/* Add Comment */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4">
          <MessageSquare className="w-4 h-4 text-brand-600" />
          Comments ({post.comments?.length ?? 0})
        </h2>

        {user ? (
          <form onSubmit={(e) => handleCreateComment(e)} className="space-y-3">
            <textarea
              rows={3}
              required
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a helpful comment... Use @username to mention someone."
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingComment}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>{submittingComment ? 'Posting...' : 'Post Comment'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-600 flex items-center justify-between">
            <span>Sign in to join the conversation and post replies.</span>
            <Link
              href="/login"
              className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Sign In
            </Link>
          </div>
        )}

        <div className="mt-4">
          {commentTree.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              No comments yet. Be the first to reply!
            </p>
          ) : (
            commentTree.map((node) => renderComment(node))
          )}
        </div>
      </section>

      {/* Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Report Content</h3>
            <p className="text-xs text-slate-500 mt-1">
              Flagged content is sent to moderators for review.
            </p>
            <form onSubmit={handleReportSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Reason</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="e.g., Spam, harassment, off-topic"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Details (optional)
                </label>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Provide additional context for moderators..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}