'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ShieldAlert, Trash2, Users, XCircle } from 'lucide-react';
import { apiFetch, formatRelativeTime } from '@/lib/api';
import { FlagItem, Role, UserSummary } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export default function ModerationPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [flags, setFlags] = useState<FlagItem[]>([]);
  const [members, setMembers] = useState<UserSummary[]>([]);
  const [filter, setFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>('PENDING');
  const [loading, setLoading] = useState(true);

  const loadFlags = useCallback(async () => {
    if (!user || (user.role !== 'ADMIN' && user.role !== 'MOD')) return;
    setLoading(true);
    try {
      const qs = filter === 'ALL' ? '' : `?status=${filter}`;
      const list = await apiFetch<FlagItem[]>(`/moderation/flags${qs}`);
      setFlags(list);
      if (user.role === 'ADMIN') {
        const userList = await apiFetch<UserSummary[]>('/users');
        setMembers(userList);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to load moderation queue', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, filter, showToast]);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.replace('/login');
      } else if (user.role === 'ADMIN' || user.role === 'MOD') {
        loadFlags();
      } else {
        setLoading(false);
      }
    }
  }, [authLoading, user, router, loadFlags]);

  const reviewFlag = async (
    flagId: string,
    status: 'APPROVED' | 'REJECTED',
    deleteTarget = false,
  ) => {
    try {
      await apiFetch(`/moderation/flags/${flagId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          deleteTarget,
          resolutionNote:
            status === 'APPROVED'
              ? deleteTarget
                ? 'Approved and removed flagged content'
                : 'Approved by moderator'
              : 'No violation found',
        }),
      });
      showToast(`Report ${status.toLowerCase()}`, 'success');
      loadFlags();
    } catch (err: any) {
      showToast(err.message || 'Action failed', 'error');
    }
  };

  const handleRoleChange = async (targetUserId: string, nextRole: Role) => {
    try {
      await apiFetch(`/users/${targetUserId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      setMembers((prev) =>
        prev.map((m) => (m.id === targetUserId ? { ...m, role: nextRole } : m)),
      );
      showToast(`Updated member role to ${nextRole}`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update role', 'error');
    }
  };

  if (authLoading || loading) {
    return <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (!user || (user.role !== 'ADMIN' && user.role !== 'MOD')) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800">
        <h1 className="text-lg font-bold">Access Restricted</h1>
        <p className="text-sm mt-1">
          Only Administrators and Moderators can access the moderation dashboard.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-6 h-6 text-amber-600" />
              Moderation Queue
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Review community reports and take action on flagged posts or comments.
            </p>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  filter === tab ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {flags.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
            No {filter === 'ALL' ? '' : filter.toLowerCase()} reports in the queue.
          </div>
        ) : (
          <div className="space-y-4">
            {flags.map((flag) => (
              <div
                key={flag.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        flag.status === 'PENDING'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : flag.status === 'APPROVED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {flag.status}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{flag.reason}</span>
                  </div>
                  <span className="text-xs text-slate-400">
                    Reported by @{flag.reporter.username} • {formatRelativeTime(flag.createdAt)}
                  </span>
                </div>

                {flag.details && <p className="text-xs text-slate-600">{flag.details}</p>}

                {flag.post && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">
                        Flagged Post by @{flag.post.author.username}
                      </span>
                      <Link
                        href={`/posts/${flag.post.id}`}
                        className="text-xs font-semibold text-brand-600 hover:underline"
                      >
                        Open Post →
                      </Link>
                    </div>
                    <p className="font-semibold text-slate-900 mt-1">{flag.post.title}</p>
                    <p className="text-slate-600 text-xs mt-1 line-clamp-2">{flag.post.content}</p>
                  </div>
                )}

                {flag.comment && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">
                        Flagged Comment by @{flag.comment.author.username}
                      </span>
                      <Link
                        href={`/posts/${flag.comment.postId}`}
                        className="text-xs font-semibold text-brand-600 hover:underline"
                      >
                        Open Thread →
                      </Link>
                    </div>
                    <p className="text-slate-700 text-xs mt-1">{flag.comment.content}</p>
                  </div>
                )}

                {flag.status === 'PENDING' ? (
                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => reviewFlag(flag.id, 'REJECTED', false)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <XCircle className="w-4 h-4 text-slate-500" />
                      Reject Report
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewFlag(flag.id, 'APPROVED', false)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Approve (Keep)
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewFlag(flag.id, 'APPROVED', true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      <Trash2 className="w-4 h-4" />
                      Approve & Remove Content
                    </button>
                  </div>
                ) : (
                  flag.resolutionNote && (
                    <p className="text-xs text-slate-500 italic">
                      Resolution: {flag.resolutionNote}
                      {flag.reviewedBy ? ` (by @${flag.reviewedBy.username})` : ''}
                    </p>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {user.role === 'ADMIN' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-brand-600" />
              Admin Role Management
            </h2>
            <span className="text-xs font-medium text-slate-500">Admin only</span>
          </div>
          <div className="divide-y divide-slate-100">
            {members.map((m) => (
              <div key={m.id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{m.displayName}</p>
                  <p className="text-xs text-slate-500">@{m.username}</p>
                </div>
                <select
                  value={m.role}
                  disabled={m.id === user.id}
                  onChange={(e) => handleRoleChange(m.id, e.target.value as Role)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-50"
                >
                  <option value="MEMBER">MEMBER</option>
                  <option value="MOD">MOD</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}