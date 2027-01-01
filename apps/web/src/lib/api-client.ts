import type { AuthTokensResponse } from '@cameriq/shared-types';
import { useAuthStore } from '@/stores/auth-store';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function tryRefreshToken(): Promise<string | null> {
  const { refreshToken, setAuth, clearAuth } = useAuthStore.getState();
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      clearAuth();
      return null;
    }
    const data = (await res.json()) as AuthTokensResponse;
    setAuth(data);
    return data.accessToken;
  } catch {
    clearAuth();
    return null;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const buildHeaders = (token: string | null) => {
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  };

  let token = useAuthStore.getState().accessToken;
  let res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: buildHeaders(token),
  });

  if (res.status === 401 && !path.startsWith('/auth/')) {
    const clonedMsg = await res.clone().text().catch(() => '');
    const isPlanBlocked = /expired|suspended/i.test(clonedMsg);
    if (isPlanBlocked) {
      useAuthStore.getState().clearAuth();
      if (typeof window !== 'undefined') {
        window.location.href = '/login?reason=expired';
      }
    } else {
      const newToken = await tryRefreshToken();
      if (newToken) {
        res = await fetch(`${API_BASE}${path}`, {
          ...init,
          headers: buildHeaders(newToken),
        });
      } else if (typeof window !== 'undefined') {
        window.location.href = '/login?reason=expired';
      }
    }
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ message: res.statusText }));
    const msg = Array.isArray(errBody.message) ? errBody.message.join(', ') : errBody.message;
    throw new ApiError(res.status, msg || 'Request failed');
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}
