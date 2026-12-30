'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { TenantBranding } from '@/hooks/use-tenant-branding';
import {
  Activity,
  AlertOctagon,
  Bell,
  Bot,
  Camera,
  Car,
  Cpu,
  CreditCard,
  FileBarChart,
  Flame,
  FlameKindling,
  HardHat,
  LayoutDashboard,
  LifeBuoy,
  MapPin,
  Plug,
  Settings,
  Shield,
  ShieldCheck,
  Video,
  Wind,
  X,
} from 'lucide-react';

interface NavGroup {
  title: string;
  items: Array<{
    pageKey: string;
    label: string;
    href: string;
    requiredActions?: string[];
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Monitoring',
    items: [
      { pageKey: 'overview', label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
      { pageKey: 'live', label: 'Live Monitoring', href: '/dashboard/live', requiredActions: ['VIEW_LIVE'], icon: Video },
      { pageKey: 'cameras', label: 'Cameras', href: '/dashboard/cameras', requiredActions: ['VIEW_LIVE', 'CONFIGURE_CAMERA', 'CONFIGURE_AI'], icon: Camera },
      { pageKey: 'camera-health', label: 'Camera Health', href: '/dashboard/camera-health', requiredActions: ['VIEW_LIVE', 'CONFIGURE_CAMERA'], icon: Activity },
      { pageKey: 'sites', label: 'Sites & Zones', href: '/dashboard/sites', requiredActions: ['VIEW_LIVE', 'CONFIGURE_CAMERA'], icon: MapPin },
      { pageKey: 'events', label: 'Events & Alerts', href: '/dashboard/events', requiredActions: ['VIEW_EVENTS'], icon: Bell },
    ],
  },
  {
    title: 'AI Modules',
    items: [
      { pageKey: 'fire-guard', label: 'Fire Detection', href: '/dashboard/fire-guard', requiredActions: ['VIEW_EVENTS', 'CONFIGURE_AI'], icon: Flame },
      { pageKey: 'smoke-guard', label: 'Smoke Detection', href: '/dashboard/smoke-guard', requiredActions: ['VIEW_EVENTS', 'CONFIGURE_AI'], icon: Wind },
      { pageKey: 'yellow-guard', label: 'Yellow Line / Zone Obstruction', href: '/dashboard/yellow-guard', requiredActions: ['VIEW_EVENTS', 'CONFIGURE_AI'], icon: AlertOctagon },
      { pageKey: 'helmet-guard', label: 'Helmet Detection', href: '/dashboard/helmet-guard', requiredActions: ['VIEW_EVENTS', 'CONFIGURE_AI'], icon: HardHat },
      { pageKey: 'extinguishers', label: 'Fire Extinguisher Visibility', href: '/dashboard/extinguishers', requiredActions: ['VIEW_EVENTS', 'CONFIGURE_AI'], icon: FlameKindling },
      { pageKey: 'models', label: 'AI Models', href: '/dashboard/models', requiredActions: ['CONFIGURE_AI', 'VIEW_ANALYTICS', 'VIEW_LIVE'], icon: Cpu },
      { pageKey: 'vehicles', label: 'Vehicle Intelligence', href: '/dashboard/vehicles', requiredActions: ['VIEW_EVENTS', 'VIEW_ANALYTICS'], icon: Car },
      { pageKey: 'safety', label: 'Worker Safety', href: '/dashboard/safety', requiredActions: ['VIEW_EVENTS', 'VIEW_ANALYTICS'], icon: HardHat },
      { pageKey: 'assistant', label: 'AI Assistant', href: '/dashboard/assistant', requiredActions: ['VIEW_ANALYTICS', 'VIEW_EVENTS'], icon: Bot },
      { pageKey: 'reports', label: 'Reports & Analytics', href: '/dashboard/reports', requiredActions: ['EXPORT_REPORTS', 'VIEW_ANALYTICS'], icon: FileBarChart },
    ],
  },
  {
    title: 'Administration',
    items: [
      { pageKey: 'users', label: 'Users & Permissions', href: '/dashboard/users', requiredActions: ['MANAGE_USERS'], icon: ShieldCheck },
      { pageKey: 'integrations', label: 'Integrations', href: '/dashboard/integrations', requiredActions: ['CONFIGURE_ALERTS', 'MANAGE_USERS'], icon: Plug },
      { pageKey: 'billing', label: 'Subscription & Usage', href: '/dashboard/billing', requiredActions: ['MANAGE_USERS'], icon: CreditCard },
      { pageKey: 'support', label: 'Support', href: '/dashboard/support', icon: LifeBuoy },
      { pageKey: 'settings', label: 'Settings', href: '/dashboard/settings', requiredActions: ['MANAGE_USERS'], icon: Settings },
    ],
  },
];

interface AppSidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  allowedPages?: string[];
  userActions?: string[];
  loadingPermissions?: boolean;
  branding?: TenantBranding;
}

const PAGE_FALLBACK: Record<string, string> = {
  'fire-guard': 'models',
  'smoke-guard': 'models',
  'helmet-guard': 'safety',
  'camera-health': 'cameras',
  sites: 'cameras',
  support: 'overview',
};

function isPageAllowed(allowedSet: Set<string> | null, pageKey: string): boolean {
  if (!allowedSet) return true;
  if (allowedSet.has(pageKey)) return true;
  const fallback = PAGE_FALLBACK[pageKey];
  return fallback ? allowedSet.has(fallback) : false;
}

export function AppSidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
  allowedPages,
  userActions,
  loadingPermissions = false,
  branding,
}: AppSidebarProps) {
  const pathname = usePathname();
  const allowedSet = allowedPages ? new Set(allowedPages) : null;
  const userActionSet = userActions ? new Set(userActions) : null;

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      <aside
        className={`fixed left-0 top-0 z-50 flex h-screen flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-all duration-300 lg:static ${
          collapsed ? 'lg:w-[84px]' : 'lg:w-[272px]'
        } ${mobileOpen ? 'w-[272px] translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-5">
          <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            {branding?.logoDataUrl ? (
              <img
                src={branding.logoDataUrl}
                alt={branding.brandDisplayName}
                className="h-9 w-9 shrink-0 rounded-lg bg-white/95 object-contain p-0.5 shadow-theme-sm"
              />
            ) : (
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-theme-sm"
                style={{ backgroundColor: branding?.primaryColor ?? '#1E3A8A' }}
              >
                {(branding?.brandShortName || branding?.brandDisplayName || 'C')[0].toUpperCase()}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-semibold tracking-tight">
                  {branding?.brandDisplayName ?? 'Client Workspace'}
                </span>
                <p className="truncate text-[10px] font-medium uppercase tracking-wider text-[var(--muted)]">
                  CCTV Safety Console
                </p>
              </div>
            )}
          </Link>

          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--border)]/40 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-3.5 py-4">
          {loadingPermissions ? (
            <div className="space-y-2.5 px-2">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-9 animate-pulse rounded-lg bg-[var(--border)]/40" />
              ))}
            </div>
          ) : (
            NAV_GROUPS.map((group) => {
              const visibleItems = group.items.filter((item) => {
                if (!isPageAllowed(allowedSet, item.pageKey)) return false;
                if (userActionSet && item.requiredActions && item.requiredActions.length > 0) {
                  return item.requiredActions.some((act) => userActionSet.has(act));
                }
                return true;
              });
              if (visibleItems.length === 0) return null;

              return (
                <div key={group.title}>
                  {!collapsed && (
                    <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                      {group.title}
                    </p>
                  )}
                  <div className="space-y-1">
                    {visibleItems.map((item) => {
                      const Icon = item.icon;
                      const active = pathname === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={onCloseMobile}
                          title={collapsed ? item.label : undefined}
                          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                            active
                              ? 'bg-brand-500/12 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400'
                              : 'text-[var(--muted)] hover:bg-[var(--border)]/40 hover:text-[var(--text)]'
                          }`}
                        >
                          <Icon className="h-[18px] w-[18px] shrink-0" />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </nav>
      </aside>
    </>
  );
}
