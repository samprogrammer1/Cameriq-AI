'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertOctagon, Pencil, Plus, Trash2 } from 'lucide-react';
import { PolygonZone, ZoneCanvas } from '@/components/zone-canvas';
import { apiFetch, ApiError } from '@/lib/api-client';

interface CameraItem {
  id: string;
  name: string;
}

interface MonitoringZoneItem {
  id: string;
  cameraId?: string;
  name: string;
  zoneType: string;
  minOverlapPct: number;
  maxDurationSec: number;
  occlusionGraceSec: number;
  targetClasses: string[];
  polygon?: { x: number; y: number }[];
  polygonJson?: { x: number; y: number }[];
  camera: { id?: string; name: string };
}

export default function YellowGuardPage() {
  const queryClient = useQueryClient();
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [cameraId, setCameraId] = useState('');
  const [zoneType, setZoneType] = useState('YELLOW_LINE');
  const [minOverlapPct, setMinOverlapPct] = useState(30);
  const [maxDurationSec, setMaxDurationSec] = useState('30');
  const [drawnZones, setDrawnZones] = useState<PolygonZone[]>([]);
  const [exclusionZones, setExclusionZones] = useState<PolygonZone[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: cameras = [] } = useQuery({
    queryKey: ['cameras'],
    queryFn: () => apiFetch<CameraItem[]>('/cameras'),
  });

  const { data: zones = [], isLoading } = useQuery({
    queryKey: ['yellow-zones'],
    queryFn: () => apiFetch<MonitoringZoneItem[]>('/fireguard/yellow-zones'),
  });

  const activePolygon = drawnZones[0]?.points ?? exclusionZones[0]?.points;

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/fireguard/yellow-zones', {
        method: 'POST',
        body: JSON.stringify({
          cameraId: cameraId || cameras[0]?.id,
          name,
          zoneType,
          minOverlapPct: Number(minOverlapPct),
          maxDurationSec: Math.max(5, Number(maxDurationSec) || 5),
          polygon: activePolygon,
        }),
      }),
    onSuccess: () => {
      setName('');
      setDrawnZones([]);
      setExclusionZones([]);
      setFeedback('YellowGuard monitoring zone created.');
      queryClient.invalidateQueries({ queryKey: ['yellow-zones'] });
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to create zone'),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/fireguard/yellow-zones/${editingZoneId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          zoneType,
          minOverlapPct: Number(minOverlapPct),
          maxDurationSec: Math.max(5, Number(maxDurationSec) || 5),
          ...(activePolygon && activePolygon.length >= 3 ? { polygon: activePolygon } : {}),
        }),
      }),
    onSuccess: () => {
      setEditingZoneId(null);
      setName('');
      setDrawnZones([]);
      setExclusionZones([]);
      setFeedback('YellowGuard monitoring zone updated.');
      queryClient.invalidateQueries({ queryKey: ['yellow-zones'] });
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to update zone'),
  });

  const startEditZone = (z: MonitoringZoneItem) => {
    setEditingZoneId(z.id);
    setName(z.name);
    setCameraId(z.cameraId ?? z.camera?.id ?? '');
    setZoneType(z.zoneType);
    setMinOverlapPct(z.minOverlapPct);
    setMaxDurationSec(String(z.maxDurationSec));
    const pts = z.polygonJson ?? z.polygon;
    setDrawnZones(pts && pts.length >= 3 ? [{ name: z.name, points: pts }] : []);
    setExclusionZones([]);
    setFeedback(null);
  };

  const cancelEdit = () => {
    setEditingZoneId(null);
    setName('');
    setDrawnZones([]);
    setExclusionZones([]);
    setMaxDurationSec('30');
    setMinOverlapPct(30);
    setFeedback(null);
  };

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/fireguard/yellow-zones/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['yellow-zones'] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          YellowGuard AI — Pathway &amp; Yellow Line Obstruction
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Monitor yellow floor markings, internal factory roads, emergency exits, and unattended objects
        </p>
      </div>

      {feedback && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="font-medium">Add Monitoring Zone</h2>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Zone Name (e.g. Main Walkway)"
            className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
          />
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
          <select
            value={zoneType}
            onChange={(e) => setZoneType(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
          >
            <option value="YELLOW_LINE">Yellow Line Obstruction</option>
            <option value="PATHWAY">Road / Walkway Blockage</option>
            <option value="EMERGENCY_EXIT">Emergency Exit Clearance</option>
            <option value="NO_STORAGE">No-Storage Zone</option>
            <option value="RESTRICTED">Restricted Machinery Zone</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">Min Overlap %</label>
              <input
                type="number"
                min={5}
                max={100}
                value={minOverlapPct}
                onChange={(e) => setMinOverlapPct(Number(e.target.value))}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">Alert After (sec)</label>
              <input
                type="number"
                min={5}
                value={maxDurationSec}
                onChange={(e) => setMaxDurationSec(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {['5', '10', '30', '60', '300'].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setMaxDurationSec(sec)}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium border ${
                      maxDurationSec === sec
                        ? 'border-blue-500 bg-blue-500/20 text-blue-400'
                        : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs text-[var(--muted)]">
              Click on the live camera feed to mark the yellow line / road polygon (min 3 points):
            </p>
            <ZoneCanvas
              cameraId={cameraId || cameras[0]?.id}
              detectionZones={drawnZones}
              exclusionZones={exclusionZones}
              savedZones={zones
                .filter((z) => {
                  const pts = z.polygonJson ?? z.polygon;
                  return (
                    (!z.cameraId || z.cameraId === (cameraId || cameras[0]?.id)) &&
                    Array.isArray(pts) &&
                    pts.length >= 3
                  );
                })
                .map((z) => ({ name: z.name, points: (z.polygonJson ?? z.polygon)! }))}
              onChangeDetectionZones={setDrawnZones}
              onChangeExclusionZones={setExclusionZones}
            />
          </div>
          {(!activePolygon || activePolygon.length < 3) && (
            <p className="text-[11px] text-amber-400">
              Mark at least 3 points on the video and click &ldquo;Finish Polygon&rdquo; before saving.
            </p>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => (editingZoneId ? updateMutation.mutate() : createMutation.mutate())}
              disabled={
                !name.trim() ||
                cameras.length === 0 ||
                (!editingZoneId && (!activePolygon || activePolygon.length < 3)) ||
                createMutation.isPending ||
                updateMutation.isPending
              }
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              {editingZoneId ? 'Update Monitoring Zone' : 'Save Monitoring Zone'}
            </button>
            {editingZoneId && (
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

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-2">
          <h2 className="mb-4 flex items-center gap-2 font-medium">
            <AlertOctagon className="h-4 w-4 text-amber-400" />
            Configured Safety Zones ({zones.length})
          </h2>
          {isLoading ? (
            <div className="text-sm text-[var(--muted)]">Loading zones...</div>
          ) : zones.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--muted)]">
              No YellowGuard zones configured yet.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {zones.map((z) => (
                <div key={z.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium">{z.name}</p>
                    <p className="text-xs text-[var(--muted)]">
                      {z.camera?.name} · {z.zoneType} · Overlap &ge; {z.minOverlapPct}% · Duration &ge;{' '}
                      {z.maxDurationSec}s
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEditZone(z)}
                      title="Edit zone"
                      className="rounded border border-[var(--border)] p-1.5 text-blue-400 hover:bg-blue-500/10"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(z.id)}
                      title="Delete zone"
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
  );
}
