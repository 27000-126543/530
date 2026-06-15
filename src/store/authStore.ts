import { create } from 'zustand';
import { auth } from '@/api/index.js';
import type { User } from '../../shared/types.js';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  initialized: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (user: Partial<User>) => void;
  checkAuth: () => Promise<void>;
}

const TOKEN_KEY = 'auth_token';

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  loading: false,
  initialized: false,

  login: async (email: string, password: string) => {
    set({ loading: true });
    try {
      const { token, user } = await auth.login({ email, password });
      localStorage.setItem(TOKEN_KEY, token);
      set({ user, token, isAuthenticated: true, loading: false, initialized: true });
    } catch (error) {
      set({ loading: false, initialized: true });
      throw error;
    }
  },

  logout: async () => {
    set({ loading: true });
    try {
      await auth.logout().catch(() => {});
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      set({ user: null, token: null, isAuthenticated: false, loading: false });
    }
  },

  updateUser: (userData: Partial<User>) => {
    set((state) => ({
      user: state.user ? { ...state.user, ...userData } : null,
    }));
  },

  checkAuth: async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      set({ initialized: true, isAuthenticated: false });
      return;
    }
    set({ token, isAuthenticated: true, initialized: false });
    try {
      const user = await auth.getCurrentUser();
      set({ user, initialized: true });
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      set({ user: null, token: null, isAuthenticated: false, initialized: true });
    }
  },
}));
