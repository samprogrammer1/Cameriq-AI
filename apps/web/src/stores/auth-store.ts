import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthTokensResponse } from '@cameriq/shared-types';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthTokensResponse['user'] | null;
  theme: 'dark' | 'light';
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  setAuth: (data: AuthTokensResponse) => void;
  clearAuth: () => void;
  toggleTheme: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      theme: 'dark',
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),
      setAuth: (data) =>
        set({
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
          user: data.user,
        }),
      clearAuth: () => set({ accessToken: null, refreshToken: null, user: null }),
      toggleTheme: () =>
        set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
    }),
    {
      name: 'cameriq-auth',
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
        theme: state.theme,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
