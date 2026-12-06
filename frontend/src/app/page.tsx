'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Flame,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { DashboardOverview } from '@/lib/types';

export default function LandingPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<DashboardOverview | null>(null);

  useEffect(() => {
    apiFetch<DashboardOverview>('/dashboard')
      .then(setOverview)
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-slate-900">
            <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center shadow-sm">
              <Zap className="w-5 h-5" />
            </div>
            <span className="text-xl tracking-tight">PulseForum</span>
          </Link>

          <nav className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="hidden sm:inline-block text-sm font-medium text-slate-600 hover:text-slate-900 px-3 py-2"
            >
              Explore Community
            </Link>
            {user ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 shadow-sm"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 shadow-sm"
                >
                  Get Started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-20 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1 text-xs font-semibold text-brand-700 mb-6">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Structured Discussions + Persistent Real-Time Chat</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold text-slate-900 tracking-tight max-w-3xl mx-auto leading-[1.1]">
          Where thoughtful threads meet{' '}
          <span className="text-brand-600">instant conversations</span>
        </h1>

        <p className="mt-6 text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
          PulseForum unites categorized forum posts, nested replies, community voting, and
          authenticated Socket.IO chat rooms with direct messaging — all backed by PostgreSQL.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href={user ? '/dashboard' : '/register'}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3.5 text-base font-semibold text-white hover:bg-brand-700 shadow-md shadow-brand-600/20 transition-all"
          >
            <span>{user ? 'Go to Dashboard' : 'Create Free Account'}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/feed"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-700 hover:bg-slate-50 transition-all"
          >
            <Flame className="w-4 h-4 text-brand-600" />
            <span>Browse Discussions</span>
          </Link>
        </div>

        {overview && (
          <div className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl mx-auto">
            {[
              { label: 'Community Members', value: overview.stats.membersCount },
              { label: 'Published Discussions', value: overview.stats.postsCount },
              { label: 'Total Comments', value: overview.stats.commentsCount },
              { label: 'Public Chat Channels', value: overview.stats.roomsCount },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="text-2xl font-bold text-slate-900">{stat.value}</div>
                <div className="text-xs font-medium text-slate-500 mt-0.5">{stat.label}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-24 grid md:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center mb-4">
            <Flame className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">Rich Discussion Threads</h3>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Create categorized posts with tags, upvote or downvote contributions without duplicates,
            and engage in nested comment threads.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
            <MessageSquare className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">Live Socket.IO Channels & DMs</h3>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Single persistent WebSocket per user with typing indicators, live online presence,
            public channels, and private direct messages stored in PostgreSQL.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">Role-Based Moderation</h3>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Members can flag inappropriate posts or comments while Admins and Moderators review
            reports from a protected moderation queue.
          </p>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-slate-700">
            <Users className="w-4 h-4 text-brand-600" />
            <span>PulseForum Community Platform</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="hover:text-slate-900">Dashboard</Link>
            <Link href="/feed" className="hover:text-slate-900">Discussions</Link>
            <Link href="/chat" className="hover:text-slate-900">Chat</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}