'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Bell,
  Camera,
  Car,
  Users,
  Video,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

interface OverviewStats {
  totalCameras: number;
  onlineCameras: number;
  offlineCameras: number;
  activeAlerts: number;
  todayEvents: number;
  vehiclesDetected: number;
  peopleDetected: number;
  criticalIncidents: number;
}

export default function DashboardOverviewPage() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['org-overview'],
    queryFn: () => apiFetch<OverviewStats>('/org/overview'),
  });

  const cards = [
    { label: 'Total Cameras', value: data?.totalCameras ?? 0, icon: Camera, tone: 'text-brand-500 bg-brand-500/10' },
    { label: 'Online Cameras', value: data?.onlineCameras ?? 0, icon: Wifi, tone: 'text-emerald-500 bg-emerald-500/10' },
    { label: 'Offline Cameras', value: data?.offlineCameras ?? 0, icon: WifiOff, tone: 'text-slate-400 bg-slate-500/10' },
    { label: 'Active Alerts', value: data?.activeAlerts ?? 0, icon: Bell, tone: 'text-amber-500 bg-amber-500/10' },
    { label: "Today's Events", value: data?.todayEvents ?? 0, icon: Activity, tone: 'text-brand-500 bg-brand-500/10' },
    { label: 'Vehicles Detected', value: data?.vehiclesDetected ?? 0, icon: Car, tone: 'text-blue-500 bg-blue-500/10' },
    { label: 'People Detected', value: data?.peopleDetected ?? 0, icon: Users, tone: 'text-emerald-500 bg-emerald-500/10' },
    { label: 'Critical Incidents', value: data?.criticalIncidents ?? 0, icon: AlertTriangle, tone: 'text-red-500 bg-red-500/10' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Operations Overview</h1>
          <p className="text-sm text-[var(--muted)]">
            Live telemetry from your organization&apos;s connected cameras and AI pipelines
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/live"
            className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium shadow-theme-sm hover:bg-[var(--border)]/30"
          >
            <Video className="h-4 w-4 text-brand-500" />
            Live Wall
          </Link>
          <Link
            href="/dashboard/cameras"
            className="flex items-center gap-2 rounded-lg bg-brand-500 px-3.5 py-2 text-xs font-medium text-white shadow-theme-sm hover:bg-brand-600"
          >
            <Camera className="h-4 w-4" />
            Manage Cameras
          </Link>
        </div>
      </div>

      {isError && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-400">
          Failed to load overview metrics: {(error as Error).message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-theme-sm transition hover:border-brand-500/30"
            >
              <div className="flex items-center justify-between">
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-medium text-[var(--muted)]">Live</span>
              </div>
              <div className="mt-4">
                <p className="text-xs font-medium text-[var(--muted)]">{card.label}</p>
                <p className="mt-1 text-3xl font-bold tabular-nums">
                  {isLoading ? '—' : card.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {!isLoading && !isError && data?.totalCameras === 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-theme-sm">
          <h2 className="text-base font-semibold">No cameras connected yet</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Use Bulk NVR / CSV Import or Add Camera to start live WebRTC monitoring and AI detection.
          </p>
          <Link
            href="/dashboard/cameras"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-xs font-medium text-white hover:bg-brand-600"
          >
            Connect Cameras
          </Link>
        </div>
      )}
    </div>
  );
}
