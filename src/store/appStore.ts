import { create } from 'zustand';

type Theme = 'light' | 'dark';

interface AppState {
  sidebarCollapsed: boolean;
  theme: Theme;
  currentPage: string;
  loading: boolean;
  toggleSidebar: () => void;
  setTheme: (theme: Theme) => void;
  setCurrentPage: (page: string) => void;
}

const SIDEBAR_KEY = 'sidebar_collapsed';

export const useAppStore = create<AppState>((set) => ({
  sidebarCollapsed: localStorage.getItem(SIDEBAR_KEY) === 'true',
  theme: 'light',
  currentPage: 'home',
  loading: false,

  toggleSidebar: () => {
    set((state) => {
      const newValue = !state.sidebarCollapsed;
      localStorage.setItem(SIDEBAR_KEY, String(newValue));
      return { sidebarCollapsed: newValue };
    });
  },

  setTheme: (theme: Theme) => {
    set({ theme });
  },

  setCurrentPage: (page: string) => {
    set({ currentPage: page });
  },
}));
