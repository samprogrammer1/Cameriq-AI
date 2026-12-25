'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Car, Plus } from 'lucide-react';
import { CameraLivePreview } from '@/components/camera-live-preview';
import { apiFetch } from '@/lib/api-client';

interface VehicleAnalytics {
  entriesToday: number;
  exitsToday: number;
  estimatedOccupancy: number;
  averageDwellSeconds: number;
}

interface VehicleRecord {
  id: string;
  plateNumber: string;
  vehicleType: string;
  authorizationStatus: 'AUTHORIZED' | 'BLOCKED' | 'VISITOR' | 'UNKNOWN';
  ownerName: string | null;
}

interface VehicleMovement {
  id: string;
  plateNumber: string;
  ocrConfidence: number;
  direction: 'ENTRY' | 'EXIT' | 'UNKNOWN';
  dwellSeconds: number | null;
  occurredAt: string;
  camera: { name: string };
  vehicleRecord: { authorizationStatus: string; ownerName: string | null } | null;
}

export default function VehiclesPage() {
  const queryClient = useQueryClient();
  const [plateNumber, setPlateNumber] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [authStatus, setAuthStatus] = useState<'AUTHORIZED' | 'BLOCKED' | 'VISITOR'>('AUTHORIZED');

  const { data: analytics } = useQuery({
    queryKey: ['vehicle-analytics'],
    queryFn: () => apiFetch<VehicleAnalytics>('/vehicles/analytics'),
  });

  const { data: records = [] } = useQuery({
    queryKey: ['vehicle-records'],
    queryFn: () => apiFetch<VehicleRecord[]>('/vehicles'),
  });

  const { data: movements = [] } = useQuery({
    queryKey: ['vehicle-movements'],
    queryFn: () => apiFetch<VehicleMovement[]>('/vehicles/movements'),
  });

  const addPlateMutation = useMutation({
    mutationFn: () =>
      apiFetch('/vehicles', {
        method: 'PUT',
        body: JSON.stringify({
          plateNumber,
          ownerName: ownerName || undefined,
          authorizationStatus: authStatus,
        }),
      }),
    onSuccess: () => {
      setPlateNumber('');
      setOwnerName('');
      queryClient.invalidateQueries({ queryKey: ['vehicle-records'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Vehicle Intelligence</h1>
        <p className="text-sm text-[var(--muted)]">
          ANPR license plate tracking, authorized vehicle registry, occupancy, and dwell time
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Entries Today', value: analytics?.entriesToday ?? 0 },
          { label: 'Exits Today', value: analytics?.exitsToday ?? 0 },
          { label: 'Est. Occupancy', value: analytics?.estimatedOccupancy ?? 0 },
          {
            label: 'Avg Dwell Time',
            value: `${Math.round((analytics?.averageDwellSeconds ?? 0) / 60)} min`,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              {card.label}
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{card.value}</p>
          </div>
        ))}
      </div>

      <CameraLivePreview title="Live Vehicle & ANPR Camera Feed" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="font-medium">Authorized Vehicle Registry</h2>
          <div className="space-y-3">
            <input
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value)}
              placeholder="Plate Number (e.g. MH12AB1234)"
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm uppercase"
            />
            <input
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Owner / Fleet Name"
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
            <select
              value={authStatus}
              onChange={(e) =>
                setAuthStatus(e.target.value as 'AUTHORIZED' | 'BLOCKED' | 'VISITOR')
              }
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            >
              <option value="AUTHORIZED">Authorized</option>
              <option value="VISITOR">Visitor</option>
              <option value="BLOCKED">Blocked</option>
            </select>
            <button
              onClick={() => addPlateMutation.mutate()}
              disabled={!plateNumber.trim() || addPlateMutation.isPending}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              Save Vehicle
            </button>
          </div>

          <div className="divide-y divide-[var(--border)] pt-2">
            {records.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2 text-xs">
                <div>
                  <p className="font-mono font-medium">{r.plateNumber}</p>
                  <p className="text-[var(--muted)]">{r.ownerName ?? '—'}</p>
                </div>
                <span className="rounded bg-[var(--border)] px-2 py-0.5 text-[10px]">
                  {r.authorizationStatus}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-2">
          <h2 className="mb-4 font-medium">Entry / Exit History</h2>
          {movements.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--muted)]">
              <Car className="mx-auto mb-2 h-7 w-7" />
              No vehicle movements recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] uppercase text-[var(--muted)]">
                  <tr>
                    <th className="py-2">Plate</th>
                    <th className="py-2">Direction</th>
                    <th className="py-2">Camera</th>
                    <th className="py-2">OCR</th>
                    <th className="py-2">Dwell</th>
                    <th className="py-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 font-mono font-medium">{m.plateNumber}</td>
                      <td className="py-2.5">{m.direction}</td>
                      <td className="py-2.5 text-[var(--muted)]">{m.camera?.name}</td>
                      <td className="py-2.5">{(m.ocrConfidence * 100).toFixed(0)}%</td>
                      <td className="py-2.5">
                        {m.dwellSeconds != null ? `${Math.round(m.dwellSeconds / 60)}m` : '—'}
                      </td>
                      <td className="py-2.5 text-[var(--muted)]">
                        {new Date(m.occurredAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
