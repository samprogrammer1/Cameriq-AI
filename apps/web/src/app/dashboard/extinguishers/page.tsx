'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FlameKindling, Pencil, Plus, Trash2 } from 'lucide-react';
import { CameraLivePreview } from '@/components/camera-live-preview';
import { PolygonZone, ZoneCanvas } from '@/components/zone-canvas';
import { apiFetch, ApiError } from '@/lib/api-client';

interface SiteItem {
  id: string;
  name: string;
}

interface CameraItem {
  id: string;
  name: string;
}

interface ExtinguisherStationItem {
  id: string;
  siteId?: string;
  cameraId?: string;
  stationCode: string;
  locationLabel: string | null;
  currentStatus: string;
  missingThresholdSec: number;
  sensitivity: string;
  stationBboxJson?: { x1: number; y1: number; x2: number; y2: number };
  camera: { id?: string; name: string; streamStatus: string };
  site: { id?: string; name: string };
}

interface ExtinguisherResponse {
  summary: {
    registered: number;
    visible: number;
    visibilityBlocked: number;
    missing: number;
    camerasUnavailable: number;
    visualLimitationNote: string;
  };
  stations: ExtinguisherStationItem[];
}

export default function ExtinguishersPage() {
  const queryClient = useQueryClient();
  const [editingStationId, setEditingStationId] = useState<string | null>(null);
  const [stationCode, setStationCode] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [siteId, setSiteId] = useState('');
  const [cameraId, setCameraId] = useState('');
  const [missingThresholdSec, setMissingThresholdSec] = useState('30');
  const [drawnZones, setDrawnZones] = useState<PolygonZone[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: sites = [] } = useQuery({
    queryKey: ['org-sites'],
    queryFn: () => apiFetch<SiteItem[]>('/org/sites'),
  });

  const { data: cameras = [] } = useQuery({
    queryKey: ['cameras'],
    queryFn: () => apiFetch<CameraItem[]>('/cameras'),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['extinguisher-stations'],
    queryFn: () => apiFetch<ExtinguisherResponse>('/fireguard/extinguishers'),
  });

  const computedBbox = (() => {
    const pts = drawnZones[0]?.points;
    if (!pts || pts.length < 3) return { x1: 0.4, y1: 0.3, x2: 0.48, y2: 0.55 };
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    return {
      x1: Math.min(...xs),
      y1: Math.min(...ys),
      x2: Math.max(...xs),
      y2: Math.max(...ys),
    };
  })();

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/fireguard/extinguishers', {
        method: 'POST',
        body: JSON.stringify({
          siteId: siteId || sites[0]?.id,
          cameraId: cameraId || cameras[0]?.id,
          stationCode,
          locationLabel: locationLabel || undefined,
          stationBbox: computedBbox,
          missingThresholdSec: Math.max(5, Number(missingThresholdSec) || 5),
        }),
      }),
    onSuccess: () => {
      setStationCode('');
      setLocationLabel('');
      setDrawnZones([]);
      setFeedback('Extinguisher station registered.');
      queryClient.invalidateQueries({ queryKey: ['extinguisher-stations'] });
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to register station'),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/fireguard/extinguishers/${editingStationId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          siteId: siteId || sites[0]?.id,
          cameraId: cameraId || cameras[0]?.id,
          stationCode,
          locationLabel: locationLabel || undefined,
          missingThresholdSec: Math.max(5, Number(missingThresholdSec) || 5),
          ...(drawnZones[0]?.points && drawnZones[0].points.length >= 3
            ? { stationBbox: computedBbox }
            : {}),
        }),
      }),
    onSuccess: () => {
      setEditingStationId(null);
      setStationCode('');
      setLocationLabel('');
      setDrawnZones([]);
      setFeedback('Station updated.');
      queryClient.invalidateQueries({ queryKey: ['extinguisher-stations'] });
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to update station'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/fireguard/extinguishers/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['extinguisher-stations'] }),
  });

  const startEditStation = (st: ExtinguisherStationItem) => {
    setEditingStationId(st.id);
    setStationCode(st.stationCode);
    setLocationLabel(st.locationLabel ?? '');
    setSiteId(st.siteId ?? st.site?.id ?? '');
    setCameraId(st.cameraId ?? st.camera?.id ?? '');
    setMissingThresholdSec(String(st.missingThresholdSec));
    if (st.stationBboxJson) {
      const { x1, y1, x2, y2 } = st.stationBboxJson;
      setDrawnZones([
        {
          name: st.stationCode,
          points: [
            { x: x1, y: y1 },
            { x: x2, y: y1 },
            { x: x2, y: y2 },
            { x: x1, y: y2 },
          ],
        },
      ]);
    } else {
      setDrawnZones([]);
    }
    setFeedback(null);
  };

  const cancelEdit = () => {
    setEditingStationId(null);
    setStationCode('');
    setLocationLabel('');
    setDrawnZones([]);
    setMissingThresholdSec('30');
    setFeedback(null);
  };

  const summary = data?.summary;
  const stations = data?.stations ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          ExtinguisherGuard AI — Presence, Visibility &amp; Access
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Digital inventory monitoring fire extinguisher visual availability and clearance zones
        </p>
      </div>

      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300">
        {summary?.visualLimitationNote ??
          'CCTV verifies visual presence, visibility, and front clearance only—not internal pressure, charge, or safety seal integrity.'}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {[
          { label: 'Registered', value: summary?.registered ?? 0 },
          { label: 'Currently Visible', value: summary?.visible ?? 0 },
          { label: 'Visibility Blocked', value: summary?.visibilityBlocked ?? 0 },
          { label: 'Missing', value: summary?.missing ?? 0 },
          { label: 'Cameras Unavailable', value: summary?.camerasUnavailable ?? 0 },
        ].map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <p className="text-xs uppercase text-[var(--muted)]">{c.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{c.value}</p>
          </div>
        ))}
      </div>

      {feedback && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="font-medium">Register Extinguisher Station</h2>
          <input
            value={stationCode}
            onChange={(e) => setStationCode(e.target.value)}
            placeholder="Station ID (e.g. FE-001)"
            className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm uppercase"
          />
          <input
            value={locationLabel}
            onChange={(e) => setLocationLabel(e.target.value)}
            placeholder="Location (e.g. Main Hall Pillar 4)"
            className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
          />
          <select
            value={siteId || sites[0]?.id || ''}
            onChange={(e) => setSiteId(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
          >
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={cameraId || cameras[0]?.id || ''}
            onChange={(e) => setCameraId(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
          >
            {cameras.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div>
            <label className="mb-1 block text-xs text-[var(--muted)]">Missing Threshold (sec)</label>
            <input
              type="number"
              min={5}
              value={missingThresholdSec}
              onChange={(e) => setMissingThresholdSec(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {['5', '10', '30', '60', '120'].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setMissingThresholdSec(sec)}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium border ${
                    missingThresholdSec === sec
                      ? 'border-blue-500 bg-blue-500/20 text-blue-400'
                      : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs text-[var(--muted)]">
              Mark Extinguisher &amp; Clearance Zone on Live Feed:
            </p>
            <ZoneCanvas
              cameraId={cameraId || cameras[0]?.id}
              detectionZones={drawnZones}
              exclusionZones={[]}
              onChangeDetectionZones={setDrawnZones}
              onChangeExclusionZones={() => undefined}
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => (editingStationId ? updateMutation.mutate() : createMutation.mutate())}
              disabled={
                !stationCode.trim() ||
                cameras.length === 0 ||
                createMutation.isPending ||
                updateMutation.isPending
              }
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              {editingStationId ? 'Update Station' : 'Register Station'}
            </button>
            {editingStationId && (
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                Cancel
              </button>
            )}
          </div>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <CameraLivePreview
            title="Live Extinguisher & Fire Camera Feed"
            selectedCameraId={cameraId || cameras[0]?.id}
            onSelectCameraId={setCameraId}
          />
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="mb-4 flex items-center gap-2 font-medium">
            <FlameKindling className="h-4 w-4 text-red-400" />
            Digital Extinguisher Inventory
          </h2>
          {isLoading ? (
            <div className="text-sm text-[var(--muted)]">Loading inventory...</div>
          ) : stations.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--muted)]">
              No fire extinguisher stations registered yet.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {stations.map((st) => (
                <div key={st.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-mono font-medium">
                      {st.stationCode}{' '}
                      <span className="font-sans text-xs text-[var(--muted)]">
                        {st.locationLabel ?? ''}
                      </span>
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {st.site?.name} · {st.camera?.name} · Missing alert: {st.missingThresholdSec}s
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-[var(--border)] px-2.5 py-0.5 text-xs font-medium">
                      {st.currentStatus}
                    </span>
                    <button
                      type="button"
                      onClick={() => startEditStation(st)}
                      title="Edit station"
                      className="rounded border border-[var(--border)] p-1.5 text-blue-400 hover:bg-blue-500/10"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(st.id)}
                      title="Delete station"
                      className="rounded border border-[var(--border)] p-1.5 text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
