'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from '@/lib/api';
import { UserSummary } from '@/lib/types';

interface AuthContextValue {
  user: UserSummary | null;
  token: string | null;
  loading: boolean;
  unreadCount: number;
  setUnreadCount: React.Dispatch<React.SetStateAction<number>>;
  login: (identifier: string, password: string) => Promise<UserSummary>;
  register: (data: {
    email: string;
    username: string;
    displayName: string;
    password: string;
  }) => Promise<UserSummary>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshMe = useCallback(async () => {
    const stored = getStoredToken();
    if (!stored) {
      setUser(null);
      setToken(null);
      setUnreadCount(0);
      setLoading(false);
      return;
    }

    try {
      setToken(stored);
      const res = await apiFetch<{ user: UserSummary; unreadNotifications: number }>('/auth/me');
      setUser(res.user);
      setUnreadCount(res.unreadNotifications ?? 0);
    } catch {
      setStoredToken(null);
      setToken(null);
      setUser(null);
      setUnreadCount(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await apiFetch<{ accessToken: string; user: UserSummary }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(res.accessToken);
    setToken(res.accessToken);
    setUser(res.user);
    apiFetch<{ unreadNotifications: number }>('/auth/me')
      .then((me) => setUnreadCount(me.unreadNotifications ?? 0))
      .catch(() => {});
    return res.user;
  }, []);

  const register = useCallback(
    async (data: { email: string; username: string; displayName: string; password: string }) => {
      const res = await apiFetch<{ accessToken: string; user: UserSummary }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      setStoredToken(res.accessToken);
      setToken(res.accessToken);
      setUser(res.user);
      setUnreadCount(0);
      return res.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await apiFetch('/auth/logout', { method: 'POST' });
      }
    } catch {
      // ignore logout error if token expired
    } finally {
      setStoredToken(null);
      setToken(null);
      setUser(null);
      setUnreadCount(0);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        unreadCount,
        setUnreadCount,
        login,
        register,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}