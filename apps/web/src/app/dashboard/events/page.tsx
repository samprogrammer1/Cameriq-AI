'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { Bell, CheckCircle2, Image as ImageIcon, ShieldAlert, X, XCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
const WS_BASE = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000';

interface EventSnapshotItem {
  id: string;
  storageKeyRaw: string;
  storageKeyAnnotated: string;
}

interface EventItem {
  id: string;
  eventType: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  confidence: number;
  status: 'NEW' | 'ACKNOWLEDGED' | 'UNDER_REVIEW' | 'RESOLVED' | 'FALSE_POSITIVE';
  occurredAt: string;
  camera: { id: string; name: string };
  site: { id: string; name: string };
  snapshots?: EventSnapshotItem[];
  metadata?: {
    detections?: Array<{
      label: string;
      confidence: number;
      bbox?: { x1: number; y1: number; x2: number; y2: number };
    }>;
  };
}

function EventSnapshotImage({
  eventId,
  accessToken,
  className,
}: {
  eventId: string;
  accessToken: string | null;
  className?: string;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    let objectUrl: string | null = null;
    let cancelled = false;

    fetch(`${API_BASE}/events/${eventId}/snapshot`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Snapshot unavailable');
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [eventId, accessToken]);

  if (failed) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 text-xs text-[var(--muted)]">
        Snapshot file unavailable on storage
      </div>
    );
  }

  if (!blobUrl) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 text-xs text-[var(--muted)]">
        Loading snapshot...
      </div>
    );
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={blobUrl} alt="Event camera snapshot" className={className} />;
}

export default function EventsPage() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [severityFilter, setSeverityFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const queryParams = new URLSearchParams();
  if (severityFilter) queryParams.set('severity', severityFilter);
  if (statusFilter) queryParams.set('status', statusFilter);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events', severityFilter, statusFilter],
    queryFn: () => apiFetch<EventItem[]>(`/events?${queryParams.toString()}`),
  });

  useEffect(() => {
    if (!accessToken) return;
    const socket = io(`${WS_BASE}/events`, {
      auth: { token: accessToken },
    });

    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['org-overview'] });
    };

    socket.on('event.created', refresh);
    socket.on('event.updated', refresh);

    return () => {
      socket.disconnect();
    };
  }, [accessToken, queryClient]);

  const statusMutation = useMutation({
    mutationFn: ({ eventId, status }: { eventId: string; status: EventItem['status'] }) =>
      apiFetch(`/events/${eventId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['org-overview'] });
      setSelectedEvent(null);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Events &amp; Alerts</h1>
          <p className="text-sm text-[var(--muted)]">
            Real-time AI detection feed with captured camera snapshots and server-enforced permissions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
          >
            <option value="">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
          >
            <option value="">All Statuses</option>
            <option value="NEW">New</option>
            <option value="ACKNOWLEDGED">Acknowledged</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="RESOLVED">Resolved</option>
            <option value="FALSE_POSITIVE">Wrong Alert</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="text-sm text-[var(--muted)]">Loading detection events...</div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center shadow-theme-sm">
          <Bell className="mx-auto h-8 w-8 text-[var(--muted)]" />
          <p className="mt-2 text-sm font-medium">No detection events</p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Verified AI detections and captured snapshots from your authorized cameras will stream here in real time.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((evt) => {
            const hasSnapshot = Boolean(evt.snapshots && evt.snapshots.length > 0);
            return (
              <div
                key={evt.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-theme-sm"
              >
                <div className="flex items-center gap-3.5">
                  {hasSnapshot ? (
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(evt)}
                      className="group relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                      title="Open snapshot photo"
                    >
                      <EventSnapshotImage
                        eventId={evt.id}
                        accessToken={accessToken}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                    </button>
                  ) : (
                    <div className="flex h-16 w-24 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)] text-[10px] text-[var(--muted)]">
                      <ShieldAlert
                        className={`mb-1 h-4 w-4 ${
                          evt.severity === 'CRITICAL'
                            ? 'text-red-400'
                            : evt.severity === 'HIGH'
                              ? 'text-amber-400'
                              : 'text-blue-400'
                        }`}
                      />
                      No Photo
                    </div>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{evt.eventType}</span>
                      <span className="rounded-md bg-[var(--border)] px-2 py-0.5 text-[10px] font-semibold">
                        {evt.severity}
                      </span>
                      <span className="rounded-md bg-[var(--accent)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                        {evt.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {evt.camera?.name} ({evt.site?.name}) · Match Score:{' '}
                      {(evt.confidence * 100).toFixed(1)}% ·{' '}
                      {new Date(evt.occurredAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {hasSnapshot && (
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(evt)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)]/20"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      View Photo
                    </button>
                  )}
                  {evt.status === 'NEW' && (
                    <button
                      type="button"
                      onClick={() =>
                        statusMutation.mutate({ eventId: evt.id, status: 'ACKNOWLEDGED' })
                      }
                      className="rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--border)]/40"
                    >
                      Acknowledge
                    </button>
                  )}
                  {evt.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      onClick={() =>
                        statusMutation.mutate({ eventId: evt.id, status: 'RESOLVED' })
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-500 hover:bg-emerald-500/25"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolve
                    </button>
                  )}
                  {evt.status !== 'FALSE_POSITIVE' && (
                    <button
                      type="button"
                      onClick={() =>
                        statusMutation.mutate({ eventId: evt.id, status: 'FALSE_POSITIVE' })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-2.5 py-1.5 text-xs text-[var(--muted)] hover:text-red-400"
                      title="Mark as Wrong Alert"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Snapshot Photo Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="tab-transition w-full max-w-3xl overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-theme-md">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div>
                <h3 className="text-base font-bold">
                  {selectedEvent.eventType} — {selectedEvent.camera?.name}
                </h3>
                <p className="text-xs text-[var(--muted)]">
                  {selectedEvent.site?.name} · Match Score: {(selectedEvent.confidence * 100).toFixed(1)}% ·{' '}
                  {new Date(selectedEvent.occurredAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--border)]/40"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex justify-center bg-black/40 p-4">
              <div className="relative inline-block overflow-hidden rounded-xl">
                <EventSnapshotImage
                  eventId={selectedEvent.id}
                  accessToken={accessToken}
                  className="block max-h-[65vh] w-auto object-contain"
                />
                {selectedEvent.metadata?.detections?.map((det, idx) => {
                  if (!det.bbox) return null;
                  const { x1, y1, x2, y2 } = det.bbox;
                  const isFire = det.label.toLowerCase().includes('fire') || det.label.toLowerCase().includes('smoke');
                  const borderColor = isFire ? '#ef4444' : '#f59e0b';
                  return (
                    <div
                      key={idx}
                      style={{
                        left: `${x1 * 100}%`,
                        top: `${y1 * 100}%`,
                        width: `${Math.max(4, (x2 - x1) * 100)}%`,
                        height: `${Math.max(4, (y2 - y1) * 100)}%`,
                        borderColor,
                      }}
                      className="pointer-events-none absolute rounded border-2"
                    >
                      <span
                        style={{ backgroundColor: borderColor }}
                        className="absolute -top-5 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold text-white shadow"
                      >
                        #{idx + 1} {det.label} {(det.confidence * 100).toFixed(0)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-3.5">
              <span className="text-xs font-medium text-[var(--muted)]">
                Severity: <strong>{selectedEvent.severity}</strong> · Status:{' '}
                <strong>{selectedEvent.status}</strong>
              </span>
              <div className="flex items-center gap-2">
                {selectedEvent.status === 'NEW' && (
                  <button
                    type="button"
                    onClick={() =>
                      statusMutation.mutate({ eventId: selectedEvent.id, status: 'ACKNOWLEDGED' })
                    }
                    className="rounded-xl border border-[var(--border)] px-3.5 py-1.5 text-xs font-medium hover:bg-[var(--border)]/40"
                  >
                    Acknowledge
                  </button>
                )}
                {selectedEvent.status !== 'RESOLVED' && (
                  <button
                    type="button"
                    onClick={() =>
                      statusMutation.mutate({ eventId: selectedEvent.id, status: 'RESOLVED' })
                    }
                    className="rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                  >
                    Mark Resolved
                  </button>
                )}
                {selectedEvent.status !== 'FALSE_POSITIVE' && (
                  <button
                    type="button"
                    onClick={() =>
                      statusMutation.mutate({ eventId: selectedEvent.id, status: 'FALSE_POSITIVE' })
                    }
                    className="rounded-xl border border-red-500/40 px-3.5 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/10"
                  >
                    Wrong Alert
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
