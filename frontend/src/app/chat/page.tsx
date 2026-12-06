'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Hash,
  MessageCircle,
  Plus,
  Send,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ChatMessage, ChatRoom, UserSummary } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { useToast } from '@/context/ToastContext';

function ChatContent() {
  const { user, loading: authLoading } = useAuth();
  const { socket, connected, onlineUserIds } = useSocket();
  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedRoomId = searchParams.get('room');

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [members, setMembers] = useState<UserSummary[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [input, setInput] = useState('');
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});

  const [showNewChannel, setShowNewChannel] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelDesc, setNewChannelDesc] = useState('');
  const [mobileListOpen, setMobileListOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  const loadRoomsAndMembers = useCallback(async () => {
    if (!user) return;
    try {
      const [roomList, memberList] = await Promise.all([
        apiFetch<ChatRoom[]>('/chat/rooms'),
        apiFetch<UserSummary[]>('/users'),
      ]);
      setRooms(roomList);
      setMembers(memberList.filter((m) => m.id !== user.id));

      setActiveRoomId((prev) => {
        if (requestedRoomId && roomList.some((r) => r.id === requestedRoomId)) {
          return requestedRoomId;
        }
        if (prev && roomList.some((r) => r.id === prev)) {
          return prev;
        }
        const general = roomList.find((r) => r.slug === 'general') || roomList[0];
        return general ? general.id : null;
      });
    } catch {
      // ignore initial error
    }
  }, [user, requestedRoomId]);

  useEffect(() => {
    loadRoomsAndMembers();
  }, [loadRoomsAndMembers]);

  useEffect(() => {
    if (!activeRoomId || !user) return;
    setLoadingMessages(true);
    setTypingUsers({});

    apiFetch<ChatMessage[]>(`/chat/rooms/${activeRoomId}/messages?limit=80`)
      .then((msgs) => {
        setMessages(msgs);
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
      })
      .catch((err) => showToast(err.message || 'Failed to load messages', 'error'))
      .finally(() => setLoadingMessages(false));

    if (socket && connected) {
      socket.emit('room:join', { roomId: activeRoomId });
    }
  }, [activeRoomId, user, socket, connected, showToast]);

  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (msg: ChatMessage) => {
      if (msg.roomId === activeRoomId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
      }
      setRooms((prev) =>
        prev.map((r) =>
          r.id === msg.roomId
            ? {
                ...r,
                lastMessage: {
                  id: msg.id,
                  content: msg.content,
                  createdAt: msg.createdAt,
                  sender: {
                    id: msg.sender.id,
                    username: msg.sender.username,
                    displayName: msg.sender.displayName,
                  },
                },
              }
            : r,
        ),
      );
    };

    const handleDmNew = () => {
      loadRoomsAndMembers();
    };

    const handleTypingUpdate = (data: {
      roomId: string;
      userId: string;
      displayName: string;
      isTyping: boolean;
    }) => {
      if (data.roomId !== activeRoomId || data.userId === user?.id) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (data.isTyping) {
          next[data.userId] = data.displayName;
        } else {
          delete next[data.userId];
        }
        return next;
      });
    };

    socket.on('message:new', handleNewMessage);
    socket.on('dm:new', handleDmNew);
    socket.on('typing:update', handleTypingUpdate);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('dm:new', handleDmNew);
      socket.off('typing:update', handleTypingUpdate);
    };
  }, [socket, activeRoomId, user?.id, loadRoomsAndMembers]);

  const handleInputChange = (val: string) => {
    setInput(val);
    if (!socket || !connected || !activeRoomId) return;

    socket.emit('typing:start', { roomId: activeRoomId });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing:stop', { roomId: activeRoomId });
    }, 1500);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = input.trim();
    if (!content || !activeRoomId) return;

    setInput('');
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (socket && connected) {
      socket.emit('typing:stop', { roomId: activeRoomId });
      socket.emit('message:send', { roomId: activeRoomId, content }, (ack?: { ok?: boolean; message?: ChatMessage }) => {
        if (ack?.message) {
          setMessages((prev) =>
            prev.some((m) => m.id === ack.message!.id) ? prev : [...prev, ack.message!],
          );
          setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
        }
      });
    } else {
      try {
        const msg = await apiFetch<ChatMessage>(`/chat/rooms/${activeRoomId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ content }),
        });
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      } catch (err: any) {
        showToast(err.message || 'Failed to send message', 'error');
      }
    }
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelName.trim()) return;
    try {
      const room = await apiFetch<ChatRoom>('/chat/rooms', {
        method: 'POST',
        body: JSON.stringify({
          name: newChannelName.trim(),
          description: newChannelDesc.trim() || undefined,
        }),
      });
      setShowNewChannel(false);
      setNewChannelName('');
      setNewChannelDesc('');
      await loadRoomsAndMembers();
      setActiveRoomId(room.id);
      showToast(`Channel #${room.name} created`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to create channel', 'error');
    }
  };

  const handleStartDm = async (targetUserId: string) => {
    try {
      const room = await apiFetch<ChatRoom>('/chat/dm', {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      });
      await loadRoomsAndMembers();
      setActiveRoomId(room.id);
      setMobileListOpen(false);
    } catch (err: any) {
      showToast(err.message || 'Could not start DM', 'error');
    }
  };

  if (authLoading || !user) {
    return <div className="h-[75vh] rounded-2xl bg-white border border-slate-200 animate-pulse" />;
  }

  const publicRooms = rooms.filter((r) => r.type !== 'DM');
  const dmRooms = rooms.filter((r) => r.type === 'DM');
  const activeRoom = rooms.find((r) => r.id === activeRoomId) || null;
  const typingList = Object.values(typingUsers);

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-900 text-sm">Channels & DMs</span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              connected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
          >
            {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {connected ? 'Live' : 'Connecting'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowNewChannel(true)}
          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-600"
          title="Create public channel"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        <div>
          <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Public Channels
          </p>
          <div className="space-y-1">
            {publicRooms.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setActiveRoomId(r.id);
                  setMobileListOpen(false);
                }}
                className={`w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                  activeRoomId === r.id
                    ? 'bg-brand-50 text-brand-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Hash className="w-4 h-4 shrink-0 text-slate-400" />
                <span className="truncate">{r.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Direct Messages
          </p>
          <div className="space-y-1">
            {dmRooms.map((r) => {
              const online =
                r.otherUser &&
                (onlineUserIds.includes(r.otherUser.id) || r.otherUser.isOnline);
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setActiveRoomId(r.id);
                    setMobileListOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                    activeRoomId === r.id
                      ? 'bg-brand-50 text-brand-700 font-semibold'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        online ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    />
                    <span className="truncate">{r.name}</span>
                  </span>
                  <MessageCircle className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Start a DM ({members.length})
          </p>
          <div className="space-y-1">
            {members.map((m) => {
              const online = onlineUserIds.includes(m.id) || m.isOnline;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleStartDm(m.id)}
                  className="w-full flex items-center justify-between rounded-xl px-3 py-1.5 text-left text-xs text-slate-600 hover:bg-slate-100"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        online ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    />
                    <span className="truncate font-medium text-slate-800">{m.displayName}</span>
                  </span>
                  <span className="text-[11px] text-brand-600 font-medium">Chat</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden flex h-[calc(100vh-8rem)] min-h-[520px]">
      <aside className="hidden md:block w-72 border-r border-slate-200 shrink-0 bg-slate-50/50">
        <SidebarContent />
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-14 px-4 sm:px-6 border-b border-slate-200 flex items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileListOpen(true)}
              className="md:hidden p-1.5 rounded-lg border border-slate-200 text-slate-600"
              aria-label="Open channels"
            >
              <Users className="w-4 h-4" />
            </button>
            {activeRoom ? (
              <div className="min-w-0">
                <h1 className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-1.5 truncate">
                  {activeRoom.type !== 'DM' ? (
                    <Hash className="w-4 h-4 text-brand-600 shrink-0" />
                  ) : (
                    <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  <span className="truncate">{activeRoom.name}</span>
                </h1>
                {activeRoom.description && (
                  <p className="text-xs text-slate-500 truncate">{activeRoom.description}</p>
                )}
              </div>
            ) : (
              <span className="text-sm font-medium text-slate-500">Select a channel</span>
            )}
          </div>
          <div className="text-xs text-slate-500 shrink-0">
            {onlineUserIds.length} online
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/40">
          {loadingMessages ? (
            <div className="text-sm text-slate-400 text-center py-8">Loading messages...</div>
          ) : messages.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-sm">
              No messages yet in this room. Say hello!
            </div>
          ) : (
            messages.map((msg) => {
              const isOwn = msg.senderId === user.id;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-2 mb-1 px-1">
                    <span className="text-xs font-semibold text-slate-700">
                      {msg.sender.displayName}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div
                    className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                      isOwn
                        ? 'bg-brand-600 text-white rounded-br-sm'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="h-6 px-4 sm:px-6 bg-white flex items-center text-xs text-slate-500 italic">
          {typingList.length > 0 && (
            <span>
              {typingList.join(', ')} {typingList.length === 1 ? 'is' : 'are'} typing...
            </span>
          )}
        </div>

        <form
          onSubmit={handleSend}
          className="p-3 sm:p-4 border-t border-slate-200 bg-white flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder={
              activeRoom ? `Message ${activeRoom.type === 'DM' ? activeRoom.name : `#${activeRoom.name}`}` : 'Select a room...'
            }
            disabled={!activeRoomId}
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-brand-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || !activeRoomId}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50 shadow-sm"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      {mobileListOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileListOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-xl flex flex-col">
            <div className="p-3 border-b border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setMobileListOpen(false)}
                className="p-1.5 rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <SidebarContent />
            </div>
          </div>
        </div>
      )}

      {showNewChannel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Create Public Channel</h3>
            <form onSubmit={handleCreateChannel} className="mt-4 space-y-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Channel Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="e.g., show-and-tell"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Description (optional)
                </label>
                <input
                  type="text"
                  value={newChannelDesc}
                  onChange={(e) => setNewChannelDesc(e.target.value)}
                  placeholder="What is this channel about?"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewChannel(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  Create Channel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<div className="h-[75vh] rounded-2xl bg-white border border-slate-200 animate-pulse" />}>
      <ChatContent />
    </Suspense>
  );
}