'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Camera, CheckCircle2, Cpu, ShieldAlert, Sliders } from 'lucide-react';
import { CameraLivePreview } from '@/components/camera-live-preview';
import { apiFetch, ApiError } from '@/lib/api-client';

interface AiModelInfo {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string | null;
  entitled?: boolean;
}

interface CameraItem {
  id: string;
  name: string;
  streamStatus: string;
  site: { name: string };
}

interface EventItem {
  id: string;
  incidentCode?: string | null;
  eventType: string;
  severity: string;
  confidence: number;
  status: string;
  occurredAt: string;
  camera?: { id: string; name: string };
  site?: { name: string };
  model?: { slug: string; name: string };
}

export function AiModuleWorkspace({
  title,
  subtitle,
  modelSlug,
  eventPrefixes,
}: {
  title: string;
  subtitle: string;
  modelSlug: string;
  eventPrefixes: string[];
}) {
  const queryClient = useQueryClient();
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [threshold, setThreshold] = useState(0.55);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: models = [], isLoading: modelsLoading } = useQuery({
    queryKey: ['ai-models'],
    queryFn: () => apiFetch<AiModelInfo[]>('/ai-models'),
  });

  const { data: cameras = [] } = useQuery({
    queryKey: ['cameras'],
    queryFn: () => apiFetch<CameraItem[]>('/cameras'),
  });

  const { data: events = [] } = useQuery({
    queryKey: ['events-module', modelSlug],
    queryFn: () => apiFetch<EventItem[]>('/events'),
  });

  const moduleModel = models.find((m) => m.slug === modelSlug);
  const isEntitled = moduleModel ? moduleModel.entitled !== false : true;
  const activeCameraId = selectedCameraId || cameras[0]?.id || '';

  const { data: camConfigData } = useQuery({
    queryKey: ['camera-ai-config', activeCameraId],
    enabled: Boolean(activeCameraId),
    queryFn: () =>
      apiFetch<{
        models: Array<{
          model: { id: string; slug: string };
          config: { enabled: boolean; confidenceThreshold: number };
        }>;
      }>(`/cameras/${activeCameraId}/ai-config`),
  });

  const activeConfig = camConfigData?.models?.find((m) => m.model.slug === modelSlug)?.config;

  const toggleMutation = useMutation({
    mutationFn: (enabled: boolean) => {
      if (!moduleModel || !activeCameraId) {
        throw new Error('Model or camera not available');
      }
      return apiFetch(`/cameras/${activeCameraId}/ai-config/${moduleModel.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          enabled,
          confidenceThreshold: threshold,
          processingFps: 2,
          detectionZones: [],
          exclusionZones: [],
        }),
      });
    },
    onSuccess: (_, enabled) => {
      queryClient.invalidateQueries({ queryKey: ['camera-ai-config', activeCameraId] });
      queryClient.invalidateQueries({ queryKey: ['cameras'] });
      setFeedback(`${title} ${enabled ? 'enabled' : 'disabled'} on selected camera.`);
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to update module config'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ eventId, status }: { eventId: string; status: string }) =>
      apiFetch(`/events/${eventId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events-module', modelSlug] }),
  });

  const moduleEvents = events.filter((e) => {
    const typeMatch = eventPrefixes.some((p) => e.eventType.toLowerCase().includes(p));
    const slugMatch = e.model?.slug === modelSlug;
    return typeMatch || slugMatch;
  });

  const criticalCount = moduleEvents.filter(
    (e) => e.severity === 'CRITICAL' || e.severity === 'HIGH',
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-[var(--muted)]">{subtitle}</p>
        </div>
        {activeCameraId && (
          <Link
            href={`/dashboard/cameras/${activeCameraId}/ai`}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--border)]/40"
          >
            <Sliders className="h-3.5 w-3.5" />
            Draw Detection Zones
          </Link>
        )}
      </div>

      {!modelsLoading && moduleModel && !isEntitled && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          This AI module is not currently entitled on your organization&apos;s package. Historical events remain preserved below.
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm">
          {feedback}
        </div>
      )}

      {/* Analytics Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between text-xs text-[var(--muted)]">
            <span>Module Entitlement</span>
            <Cpu className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <p className="mt-2 text-lg font-bold">{isEntitled ? 'Entitled & Active' : 'Locked'}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between text-xs text-[var(--muted)]">
            <span>Total Module Events</span>
            <Bell className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-lg font-bold">{moduleEvents.length}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between text-xs text-[var(--muted)]">
            <span>High / Critical Alerts</span>
            <ShieldAlert className="h-4 w-4 text-red-400" />
          </div>
          <p className="mt-2 text-lg font-bold">{criticalCount}</p>
        </div>
      </div>

      {/* Camera Assignment & Controls */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="font-semibold">Camera Configuration</h2>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Target Camera</label>
            <select
              value={activeCameraId}
              onChange={(e) => setSelectedCameraId(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            >
              {cameras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.site?.name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 flex justify-between text-xs font-medium">
              <span>Confidence Sensitivity</span>
              <span>{Math.round(threshold * 100)}%</span>
            </label>
            <input
              type="range"
              min={0.3}
              max={0.95}
              step={0.05}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3 text-xs">
            <span>Current Status</span>
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${
                activeConfig?.enabled
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-slate-500/15 text-slate-400'
              }`}
            >
              {activeConfig?.enabled ? 'ENABLED' : 'DISABLED'}
            </span>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={!activeCameraId || !isEntitled || toggleMutation.isPending}
              onClick={() => toggleMutation.mutate(true)}
              className="flex-1 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
            >
              Enable Module
            </button>
            <button
              type="button"
              disabled={!activeCameraId || toggleMutation.isPending}
              onClick={() => toggleMutation.mutate(false)}
              className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-semibold disabled:opacity-40"
            >
              Disable
            </button>
          </div>
        </div>

        <div className="lg:col-span-2">
          <CameraLivePreview
            title={`${title} — Live Feed`}
            selectedCameraId={activeCameraId}
            onSelectCameraId={setSelectedCameraId}
          />
        </div>
      </div>

      {/* Module Event History */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="mb-3 font-semibold">Recent {title} Incidents</h2>
        {moduleEvents.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No incidents recorded for this module yet.</p>
        ) : (
          <div className="space-y-2">
            {moduleEvents.slice(0, 20).map((evt) => (
              <div
                key={evt.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] px-4 py-2.5 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {evt.incidentCode ? `[${evt.incidentCode}] ` : ''}
                    {evt.eventType} · {evt.camera?.name ?? 'Camera'}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    Severity: {evt.severity} · Confidence: {(evt.confidence * 100).toFixed(0)}% ·{' '}
                    {new Date(evt.occurredAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[var(--border)] px-2.5 py-0.5 text-xs">
                    {evt.status}
                  </span>
                  {evt.status === 'OPEN' && (
                    <button
                      type="button"
                      onClick={() =>
                        statusMutation.mutate({ eventId: evt.id, status: 'ACKNOWLEDGED' })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs hover:bg-[var(--border)]/40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      Acknowledge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
