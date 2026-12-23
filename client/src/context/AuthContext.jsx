import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useLanguage } from './LanguageContext';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const queryClient = useQueryClient();
  const { setLang } = useLanguage();
  const accessKey = useRef('');
  const preferenceKey = useRef('');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const applyUser = useCallback((nextUser) => {
    const nextKey = JSON.stringify([nextUser?._id, nextUser?.role, [...(nextUser?.permissions || [])].sort()]);
    if (accessKey.current !== nextKey) {
      queryClient.clear();
      accessKey.current = nextKey;
    }
    setUser(nextUser);
    const nextPreferences = JSON.stringify([nextUser?._id, nextUser?.newsPreferences?.language, nextUser?.newsPreferences?.completedAt]);
    if (preferenceKey.current !== nextPreferences) {
      preferenceKey.current = nextPreferences;
      if (nextUser?.newsPreferences?.completedAt) setLang(nextUser.newsPreferences.language);
    }
  }, [queryClient, setLang]);

  const fetchMe = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      applyUser(data.data);
    } catch {
      applyUser(null);
    } finally {
      setLoading(false);
    }
  }, [applyUser]);

  useEffect(() => {
    fetchMe();
    const refreshOnFocus = () => fetchMe();
    window.addEventListener('focus', refreshOnFocus);
    return () => window.removeEventListener('focus', refreshOnFocus);
  }, [fetchMe]);

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    applyUser(data.data.user);
    return data.data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    applyUser(data.data.user);
    return data.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      applyUser(null);
    }
  };

  const saveNewsPreferences = async (preferences) => {
    const { data } = await api.put('/reader/news-preferences', preferences);
    applyUser(data.data);
    await queryClient.invalidateQueries({ queryKey: ['landing-news'] });
    return data.data;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser: fetchMe, saveNewsPreferences }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
