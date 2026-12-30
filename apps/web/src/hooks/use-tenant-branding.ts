'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';

export interface TenantBranding {
  organizationId: string;
  brandDisplayName: string;
  brandShortName?: string | null;
  logoDataUrl?: string | null;
  faviconDataUrl?: string | null;
  primaryColor?: string;
  accentColor?: string;
}

export function useTenantBranding() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);

  const query = useQuery({
    queryKey: ['org-branding', user?.organizationId],
    enabled: Boolean(accessToken && user?.organizationId),
    queryFn: () => apiFetch<TenantBranding>('/org/branding'),
  });

  const branding: TenantBranding = query.data ?? {
    organizationId: user?.organizationId ?? '',
    brandDisplayName: user?.organizationName ?? 'Client Workspace',
    brandShortName: (user?.organizationName ?? 'Workspace').slice(0, 14),
    logoDataUrl: null,
    faviconDataUrl: null,
    primaryColor: '#1E3A8A',
    accentColor: '#2563EB',
  };

  useEffect(() => {
    if (!branding.brandDisplayName) return;
    document.title = `${branding.brandDisplayName} — AI-Powered CCTV Monitoring Platform`;
    if (branding.faviconDataUrl) {
      let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = branding.faviconDataUrl;
    }
  }, [branding.brandDisplayName, branding.faviconDataUrl]);

  return branding;
}
