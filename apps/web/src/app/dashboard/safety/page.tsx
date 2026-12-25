'use client';

import { useQuery } from '@tanstack/react-query';
import { HardHat } from 'lucide-react';
import { CameraLivePreview } from '@/components/camera-live-preview';
import { apiFetch } from '@/lib/api-client';

interface EventItem {
  id: string;
  eventType: string;
  severity: string;
  confidence: number;
  occurredAt: string;
  camera: { name: string };
}

export default function WorkerSafetyPage() {
  const { data: events = [], isLoading } = useQuery({
    queryKey: ['safety-events'],
    queryFn: () => apiFetch<EventItem[]>('/events'),
  });

  const safetyEvents = events.filter((e) =>
    /helmet|vest|glove|glass|ppe|fall|machinery|safety/i.test(e.eventType),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Worker Safety &amp; Industrial AI</h1>
        <p className="text-sm text-[var(--muted)]">
          PPE compliance (helmet, vest, gloves, glasses), fall detection, and restricted machinery zones
        </p>
      </div>

      <CameraLivePreview title="Live Worker Safety & PPE Camera Feed" />

      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
        Operational Notice: PPE and precision manufacturing defect detection require calibrated camera
        angles and site validation before production SLA enforcement.
      </div>

      {isLoading ? (
        <div className="text-sm text-[var(--muted)]">Loading safety events...</div>
      ) : safetyEvents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <HardHat className="mx-auto h-8 w-8 text-[var(--muted)]" />
          <p className="mt-2 text-sm font-medium">No worker safety incidents recorded</p>
        </div>
      ) : (
        <div className="space-y-2">
          {safetyEvents.map((e) => (
            <div
              key={e.id}
              className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm"
            >
              <div>
                <p className="font-medium">{e.eventType}</p>
                <p className="text-xs text-[var(--muted)]">
                  {e.camera?.name} · {(e.confidence * 100).toFixed(1)}% ·{' '}
                  {new Date(e.occurredAt).toLocaleString()}
                </p>
              </div>
              <span className="rounded bg-[var(--border)] px-2 py-0.5 text-xs">{e.severity}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
