'use client';

import { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { AlarmListener } from '@/components/alarm-listener';
import { AppFooter } from '@/components/branding/PartnerBranding';
import { PersistentLiveMonitor } from '@/components/persistent-live-monitor';
import { AppHeader } from '@/components/tailadmin/AppHeader';
import { AppSidebar, NAV_GROUPS } from '@/components/tailadmin/AppSidebar';
import { useTenantBranding } from '@/hooks/use-tenant-branding';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';

function resolvePageKey(pathname: string): string {
  if (pathname === '/dashboard') return 'overview';
  const segment = pathname.replace('/dashboard/', '').split('/')[0];
  return segment || 'overview';
}

const REQUIRED_ACTIONS_BY_PAGE = new Map(
  NAV_GROUPS.flatMap((g) => g.items.map((item) => [item.pageKey, item.requiredActions] as const)),
);

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const accessToken = useAuthStore((s) => s.accessToken);
  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const branding = useTenantBranding();

  const { data: entitlements, isLoading: entitlementsLoading } = useQuery({
    queryKey: ['org-entitlements'],
    enabled: Boolean(hasHydrated && accessToken),
    queryFn: () =>
      apiFetch<{ allowedPages?: string[]; userActions?: string[] }>('/org/entitlements'),
  });

  useEffect(() => {
    if (hasHydrated && !accessToken) {
      router.replace('/login');
    }
  }, [hasHydrated, accessToken, router]);

  if (!hasHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-sm text-[var(--muted)]">
        Restoring session...
      </div>
    );
  }

  if (!accessToken) {
    return null;
  }

  const allowedPages = entitlements?.allowedPages;
  const userActions = entitlements?.userActions;
  const currentPageKey = resolvePageKey(pathname);
  const PAGE_FALLBACK: Record<string, string> = {
    'fire-guard': 'models',
    'smoke-guard': 'models',
    'helmet-guard': 'safety',
    'camera-health': 'cameras',
    sites: 'cameras',
    support: 'overview',
  };
  const fallbackKey = PAGE_FALLBACK[currentPageKey];
  const pageAllowedByOrg =
    !allowedPages ||
    allowedPages.includes(currentPageKey) ||
    (fallbackKey ? allowedPages.includes(fallbackKey) : false);
  const requiredActions = REQUIRED_ACTIONS_BY_PAGE.get(currentPageKey);
  const pageAllowedByRole =
    !userActions ||
    !requiredActions ||
    requiredActions.length === 0 ||
    requiredActions.some((act) => userActions.includes(act));

  const isPageAllowed = pageAllowedByOrg && pageAllowedByRole;
  const liveRequiredActions = REQUIRED_ACTIONS_BY_PAGE.get('live');
  const isLiveAllowed =
    (!allowedPages || allowedPages.includes('live')) &&
    (!userActions ||
      !liveRequiredActions ||
      liveRequiredActions.length === 0 ||
      liveRequiredActions.some((act) => userActions.includes(act)));

  return (
    <div className="flex min-h-screen bg-[var(--bg)]">
      <AppSidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        allowedPages={allowedPages}
        userActions={userActions}
        loadingPermissions={entitlementsLoading}
        branding={branding}
      />

      <div className="flex flex-1 flex-col overflow-x-hidden">
        <AppHeader
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          onOpenMobile={() => setMobileOpen(true)}
          branding={branding}
        />
        <main className="mx-auto w-full max-w-screen-2xl flex-1 p-4 md:p-6">
          <AlarmListener />
          {!entitlementsLoading && isLiveAllowed && (
            <PersistentLiveMonitor active={pathname === '/dashboard/live'} />
          )}
          {entitlementsLoading ? (
            <div className="flex h-64 items-center justify-center text-sm text-[var(--muted)]">
              Loading permissions...
            </div>
          ) : isPageAllowed ? (
            children
          ) : (
            <div className="mx-auto mt-12 max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-theme-sm">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/15 text-red-400">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold">Access Restricted</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">
                You do not have permission to view this page. Contact your organization administrator.
              </p>
            </div>
          )}
        </main>
        <AppFooter />
      </div>
    </div>
  );
}
