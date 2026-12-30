'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, Camera, Wifi, WifiOff } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

interface CameraItem {
  id: string;
  name: string;
  cameraType: string;
  streamStatus: string;
  aiStatus: string;
  healthScore?: number | null;
  lastSeenAt?: string | null;
  site?: { name: string };
}

export default function CameraHealthPage() {
  const { data: cameras = [], isLoading } = useQuery({
    queryKey: ['cameras'],
    queryFn: () => apiFetch<CameraItem[]>('/cameras'),
  });

  const online = cameras.filter((c) => c.streamStatus === 'ONLINE').length;
  const offline = cameras.length - online;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Camera Health</h1>
        <p className="text-sm text-[var(--muted)]">
          Live connectivity, stream health scores, and AI processing status per camera
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs text-[var(--muted)]">Total Cameras</p>
          <p className="mt-1 text-2xl font-bold">{cameras.length}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs text-[var(--muted)]">Online Streams</p>
          <p className="mt-1 text-2xl font-bold text-emerald-500">{online}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs text-[var(--muted)]">Offline / Attention</p>
          <p className="mt-1 text-2xl font-bold text-amber-400">{offline}</p>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-[var(--muted)]">Checking camera health...</p>
      ) : cameras.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
          No cameras registered yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {cameras.map((cam) => {
            const isOnline = cam.streamStatus === 'ONLINE';
            return (
              <div
                key={cam.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Camera className="h-4 w-4 text-[var(--accent)]" />
                    <span className="font-semibold">{cam.name}</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                      isOnline
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-red-500/15 text-red-400'
                    }`}
                  >
                    {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                    {cam.streamStatus}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[var(--muted)]">
                  Site: {cam.site?.name ?? '-'} · Type: {cam.cameraType} · AI: {cam.aiStatus}
                </p>
                <div className="mt-3 flex items-center justify-between text-xs text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Activity className="h-3.5 w-3.5" />
                    Health: {cam.healthScore ?? (isOnline ? 100 : 0)}%
                  </span>
                  <span>
                    {cam.lastSeenAt ? new Date(cam.lastSeenAt).toLocaleTimeString() : 'Never'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
