'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Bell, HelpCircle, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun } from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import type { TenantBranding } from '@/hooks/use-tenant-branding';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';

interface AppHeaderProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenMobile: () => void;
  branding?: TenantBranding;
}

export function AppHeader({ collapsed, onToggleCollapse, onOpenMobile, branding }: AppHeaderProps) {
  const router = useRouter();
  const { user, theme, toggleTheme, clearAuth } = useAuthStore();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [selectedSite, setSelectedSite] = useState('all');

  const { data: sites = [] } = useQuery({
    queryKey: ['org-sites'],
    enabled: Boolean(user),
    queryFn: () => apiFetch<Array<{ id: string; name: string }>>('/org/sites').catch(() => []),
  });

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 backdrop-blur lg:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMobile}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--border)]/40 lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <button
            onClick={onToggleCollapse}
            className="hidden h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--border)]/40 lg:flex"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>

          <div className="relative hidden sm:block">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--muted)]" />
            <input
              type="text"
              readOnly
              onClick={() => router.push('/dashboard/assistant')}
              placeholder="Search cameras, events or ask AI..."
              className="w-72 cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2 pl-9 pr-12 text-xs text-[var(--muted)] outline-none hover:border-brand-500/50 xl:w-96"
            />
            <span className="pointer-events-none absolute right-2.5 top-2 rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] text-[var(--muted)]">
              AI
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={selectedSite}
            onChange={(e) => setSelectedSite(e.target.value)}
            aria-label="Site selector"
            className="hidden rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs md:block"
          >
            <option value="all">All Sites</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--border)]/40"
            title="Toggle Dark / Light Mode"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            href="/dashboard/events"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--border)]/40"
            title="Events & Alerts"
          >
            <Bell className="h-4 w-4" />
          </Link>

          <Link
            href="/dashboard/support"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--border)]/40"
            title="Help & Support"
          >
            <HelpCircle className="h-4 w-4" />
          </Link>

          <div className="ml-1 flex items-center gap-3 border-l border-[var(--border)] pl-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500/15 text-xs font-semibold text-brand-500">
              {(user?.fullName ?? 'U').slice(0, 2).toUpperCase()}
            </div>
            <div className="hidden text-left md:block">
              <p className="text-xs font-semibold leading-tight">{user?.fullName}</p>
              <p className="text-[11px] text-[var(--muted)]">
                {branding?.brandDisplayName ?? user?.organizationName}
              </p>
            </div>
            <button
              onClick={() => setConfirmLogout(true)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-red-400 hover:bg-red-500/10"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <ConfirmModal
        open={confirmLogout}
        title="Sign out of SBC × NOVYX?"
        description="You will be signed out of your AI-Powered CCTV Monitoring Platform session and returned to the login screen."
        confirmLabel="Yes, Sign Out"
        variant="danger"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          clearAuth();
          router.push('/login');
        }}
      />
    </>
  );
}
