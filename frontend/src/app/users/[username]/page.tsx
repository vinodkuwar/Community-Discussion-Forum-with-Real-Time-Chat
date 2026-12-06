'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { MessageCircle, Shield } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ChatRoom, Post, UserSummary } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { PostCard } from '@/components/PostCard';

type UserDetail = UserSummary & { posts: Post[] };

export default function PublicUserProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [profile, setProfile] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<UserDetail>(`/users/${username}`)
      .then(setProfile)
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [username]);

  const handleMessageUser = async () => {
    if (!user) {
      router.push('/login');
      return;
    }
    if (!profile) return;
    try {
      const room = await apiFetch<ChatRoom>('/chat/dm', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: profile.id }),
      });
      router.push(`/chat?room=${room.id}`);
    } catch (err: any) {
      showToast(err.message || 'Could not open direct message', 'error');
    }
  };

  if (loading) {
    return <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (!profile) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-700">
        Member not found.
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-brand-100 text-brand-700 text-2xl font-bold flex items-center justify-center">
            {profile.displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{profile.displayName}</h1>
              <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                <Shield className="w-3 h-3 text-brand-600" />
                {profile.role}
              </span>
            </div>
            <p className="text-sm text-slate-500">@{profile.username}</p>
            {profile.bio && <p className="mt-2 text-sm text-slate-700">{profile.bio}</p>}
          </div>
        </div>

        {(!user || user.id !== profile.id) && (
          <button
            type="button"
            onClick={handleMessageUser}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Send Direct Message</span>
          </button>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          Posts by {profile.displayName} ({profile.posts.length})
        </h2>
        {profile.posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No posts published yet.
          </div>
        ) : (
          profile.posts.map((p) => (
            <PostCard key={p.id} post={{ ...p, author: profile }} />
          ))
        )}
      </div>
    </div>
  );
}