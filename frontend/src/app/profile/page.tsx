'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bookmark, FileText, Save, Shield, User } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Post } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { PostCard } from '@/components/PostCard';

export default function ProfilePage() {
  const { user, loading: authLoading, refreshMe } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [myPosts, setMyPosts] = useState<Post[]>([]);
  const [bookmarks, setBookmarks] = useState<Post[]>([]);
  const [activeTab, setActiveTab] = useState<'posts' | 'bookmarks'>('posts');

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName);
    setBio(user.bio || '');
    apiFetch<{ items: Post[] }>(`/posts?authorId=${user.id}&limit=20`)
      .then((res) => setMyPosts(res.items))
      .catch(() => {});
    apiFetch<Post[]>('/posts/bookmarks/me')
      .then(setBookmarks)
      .catch(() => {});
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ displayName, bio }),
      });
      await refreshMe();
      showToast('Profile updated!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !user) {
    return <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-brand-100 text-brand-700 text-2xl font-bold flex items-center justify-center">
              {user.displayName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{user.displayName}</h1>
              <p className="text-sm text-slate-500">
                @{user.username} • {user.email}
              </p>
              <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                <Shield className="w-3 h-3 text-brand-600" />
                {user.role}
              </span>
            </div>
          </div>
          <div className="flex gap-3 text-center">
            <div className="rounded-xl bg-slate-50 px-4 py-2 border border-slate-200">
              <div className="text-lg font-bold text-slate-900">{user._count?.posts ?? myPosts.length}</div>
              <div className="text-xs text-slate-500">Posts</div>
            </div>
            <div className="rounded-xl bg-slate-50 px-4 py-2 border border-slate-200">
              <div className="text-lg font-bold text-slate-900">{user._count?.comments ?? 0}</div>
              <div className="text-xs text-slate-500">Comments</div>
            </div>
            <div className="rounded-xl bg-slate-50 px-4 py-2 border border-slate-200">
              <div className="text-lg font-bold text-slate-900">{bookmarks.length}</div>
              <div className="text-xs text-slate-500">Saved</div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <User className="w-4 h-4 text-brand-600" /> Edit Profile
          </h2>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Display Name</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={50}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Bio</label>
            <textarea
              rows={3}
              maxLength={300}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell the community about yourself..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('posts')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'posts'
                ? 'bg-brand-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Your Discussions ({myPosts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bookmarks')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'bookmarks'
                ? 'bg-brand-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span>Saved Bookmarks ({bookmarks.length})</span>
          </button>
        </div>

        {activeTab === 'posts' ? (
          myPosts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              You have not created any posts yet.
            </div>
          ) : (
            myPosts.map((p) => <PostCard key={p.id} post={p} />)
          )
        ) : bookmarks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No saved bookmarks yet. Click Save on any discussion to bookmark it here.
          </div>
        ) : (
          bookmarks.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              onBookmarkUpdated={(pid, isSaved) => {
                if (!isSaved) setBookmarks((prev) => prev.filter((item) => item.id !== pid));
              }}
            />
          ))
        )}
      </div>
    </div>
  );
}