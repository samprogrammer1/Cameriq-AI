'use client';

import { useState, MouseEvent } from 'react';

export interface ZonePoint {
  x: number;
  y: number;
}

export interface PolygonZone {
  name: string;
  points: ZonePoint[];
}

interface ZoneCanvasProps {
  detectionZones: PolygonZone[];
  exclusionZones: PolygonZone[];
  onChangeDetectionZones: (zones: PolygonZone[]) => void;
  onChangeExclusionZones: (zones: PolygonZone[]) => void;
}

export function ZoneCanvas({
  detectionZones,
  exclusionZones,
  onChangeDetectionZones,
  onChangeExclusionZones,
}: ZoneCanvasProps) {
  const [mode, setMode] = useState<'detection' | 'exclusion'>('detection');
  const [draftPoints, setDraftPoints] = useState<ZonePoint[]>([]);

  const handleSvgClick = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, Number(((e.clientX - rect.left) / rect.width).toFixed(4))));
    const y = Math.min(1, Math.max(0, Number(((e.clientY - rect.top) / rect.height).toFixed(4))));
    setDraftPoints((prev) => [...prev, { x, y }]);
  };

  const commitPolygon = () => {
    if (draftPoints.length < 3) return;
    if (mode === 'detection') {
      onChangeDetectionZones([
        ...detectionZones,
        { name: `Zone ${detectionZones.length + 1}`, points: draftPoints },
      ]);
    } else {
      onChangeExclusionZones([
        ...exclusionZones,
        { name: `Mask ${exclusionZones.length + 1}`, points: draftPoints },
      ]);
    }
    setDraftPoints([]);
  };

  const toSvgPoints = (pts: ZonePoint[]) => pts.map((p) => `${p.x * 100},${p.y * 100}`).join(' ');

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('detection')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              mode === 'detection'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : 'border border-[var(--border)] text-[var(--muted)]'
            }`}
          >
            Draw Detection Zone
          </button>
          <button
            type="button"
            onClick={() => setMode('exclusion')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              mode === 'exclusion'
                ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                : 'border border-[var(--border)] text-[var(--muted)]'
            }`}
          >
            Draw Exclusion Mask
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={draftPoints.length < 3}
            onClick={commitPolygon}
            className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
          >
            Finish Polygon ({draftPoints.length} pts)
          </button>
          <button
            type="button"
            onClick={() => {
              setDraftPoints([]);
              onChangeDetectionZones([]);
              onChangeExclusionZones([]);
            }}
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted)]"
          >
            Clear All
          </button>
        </div>
      </div>

      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-[var(--border)] bg-slate-950">
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-600">
          Click on the camera preview area to place polygon vertices (min 3 points)
        </div>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          onClick={handleSvgClick}
          className="relative z-10 h-full w-full cursor-crosshair"
        >
          {detectionZones.map((z, idx) => (
            <polygon
              key={`det-${idx}`}
              points={toSvgPoints(z.points)}
              fill="rgba(16, 185, 129, 0.25)"
              stroke="#10b981"
              strokeWidth="0.6"
            />
          ))}
          {exclusionZones.map((z, idx) => (
            <polygon
              key={`exc-${idx}`}
              points={toSvgPoints(z.points)}
              fill="rgba(239, 68, 68, 0.25)"
              stroke="#ef4444"
              strokeWidth="0.6"
            />
          ))}
          {draftPoints.length > 0 && (
            <polyline
              points={toSvgPoints(draftPoints)}
              fill="none"
              stroke={mode === 'detection' ? '#34d399' : '#f87171'}
              strokeWidth="0.7"
              strokeDasharray="1.5 1"
            />
          )}
        </svg>
      </div>
    </div>
  );
}
