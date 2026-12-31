'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Pause, Play } from 'lucide-react';
import { io } from 'socket.io-client';
import { DetectionOverlayBox, HlsPlayer, LiveZonePolygon } from '@/components/hls-player';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';

interface CameraAiModelRef {
  model: { slug: string; name: string };
}

interface CameraItem {
  id: string;
  name: string;
  streamStatus: string;
  aiStatus?: string;
  site: { name: string };
  aiConfigs?: CameraAiModelRef[];
}

interface YellowZoneItem {
  id: string;
  cameraId: string;
  name: string;
  zoneType?: string;
  polygonJson?: { x: number; y: number }[];
  polygon?: { x: number; y: number }[];
}

interface EntitlementsResponse {
  enabledModels?: Array<{ slug: string; name: string }>;
}

interface StreamTokenResponse {
  hlsUrl: string;
  webrtcUrl: string;
  expiresInSec: number;
}

const WS_BASE = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000';

const MODEL_LEGEND_INFO: Record<string, { label: string; dotClass: string }> = {
  'fire-detector-v1': { label: 'Fire (Small=Green, Danger=Red)', dotClass: 'bg-red-500' },
  'smoke-detector-v1': { label: 'Smoke=Red', dotClass: 'bg-red-400' },
  'yellow-guard-v1': { label: 'YellowGuard (Clear=Green, Danger=Red)', dotClass: 'bg-amber-400' },
  'extinguisher-guard-v1': { label: 'ExtinguisherGuard', dotClass: 'bg-orange-400' },
  'person-detector-v1': { label: 'Person=Green', dotClass: 'bg-emerald-500' },
  'vehicle-detector-v1': { label: 'Vehicle=Blue', dotClass: 'bg-blue-500' },
  'anpr-v1': { label: 'ANPR=Blue', dotClass: 'bg-sky-500' },
  'ppe-detector-v1': { label: 'PPE=Amber', dotClass: 'bg-amber-500' },
};

function CameraStreamCard({
  camera,
  detections,
  zones,
  permittedSlugs,
}: {
  camera: CameraItem;
  detections: DetectionOverlayBox[];
  zones: LiveZonePolygon[];
  permittedSlugs: Set<string> | null;
}) {
  const queryClient = useQueryClient();
  const [urls, setUrls] = useState<{ hls: string | null; webrtc: string | null }>({
    hls: null,
    webrtc: null,
  });
  const [showBoxes, setShowBoxes] = useState(true);
  const isPaused = camera.aiStatus === 'PAUSED';

  const pauseMutation = useMutation({
    mutationFn: (pause: boolean) =>
      apiFetch(`/cameras/${camera.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ aiStatus: pause ? 'PAUSED' : 'ACTIVE' }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cameras'] });
    },
  });

  useEffect(() => {
    if (isPaused) {
      setUrls({ hls: null, webrtc: null });
      return;
    }
    let active = true;
    const fetchToken = () => {
      apiFetch<StreamTokenResponse>(`/cameras/${camera.id}/stream-token`, { method: 'POST' })
        .then((res) => {
          if (active) setUrls({ hls: res.hlsUrl, webrtc: res.webrtcUrl });
        })
        .catch(() => {
          if (active) setUrls({ hls: null, webrtc: null });
        });
    };

    fetchToken();
    const refreshTimer = setInterval(fetchToken, 8 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(refreshTimer);
    };
  }, [camera.id, isPaused]);

  const activeModels = (camera.aiConfigs ?? [])
    .map((c) => c.model)
    .filter((m) => !permittedSlugs || permittedSlugs.has(m.slug));

  const visibleDetections =
    showBoxes && !isPaused
      ? detections.filter(
          (d) => !permittedSlugs || !d.modelSlug || permittedSlugs.has(d.modelSlug),
        )
      : [];
  const visibleZones = showBoxes && !isPaused ? zones : [];

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      {isPaused ? (
        <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-black/90 text-xs text-amber-400">
          <Pause className="h-6 w-6" />
          <span>Camera Paused (Stream &amp; AI Monitoring stopped)</span>
        </div>
      ) : (
        <HlsPlayer
          src={urls.hls}
          webrtcSrc={urls.webrtc}
          cameraName={camera.name}
          detections={visibleDetections}
          zones={visibleZones}
        />
      )}
      <div className="space-y-2.5 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium">{camera.name}</p>
            <p className="text-xs text-[var(--muted)]">{camera.site?.name}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pauseMutation.isPending}
              onClick={() => pauseMutation.mutate(!isPaused)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                isPaused
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
              }`}
              title={isPaused ? 'Resume camera & AI' : 'Pause camera & AI'}
            >
              {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              {isPaused ? 'Resume' : 'Pause'}
            </button>
            <button
              type="button"
              onClick={() => setShowBoxes((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                showBoxes
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                  : 'border-[var(--border)] bg-transparent text-[var(--muted)]'
              }`}
              title="Toggle AI bounding boxes and zones on this camera"
            >
              {showBoxes ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              {showBoxes ? 'AI Boxes ON' : 'AI Boxes OFF'}
            </button>
            {visibleDetections.length > 0 && (
              <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-medium text-red-400">
                {visibleDetections.length} AI box
              </span>
            )}
            <span className="rounded-full bg-[var(--border)] px-2 py-0.5 text-xs">
              {camera.streamStatus}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-2">
          <span className="text-[11px] text-[var(--muted)]">Active AI:</span>
          {activeModels.length === 0 ? (
            <span className="text-[11px] text-[var(--muted)]">None enabled</span>
          ) : (
            activeModels.map((m) => (
              <span
                key={m.slug}
                className="rounded-md bg-[var(--bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--text)] border border-[var(--border)]"
              >
                {m.name}
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function PersistentLiveMonitor({ active }: { active: boolean }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeRef = useRef(active);
  activeRef.current = active;
  const [boxesByCamera, setBoxesByCamera] = useState<Record<string, DetectionOverlayBox[]>>({});
  const [liveBoxesByCamera, setLiveBoxesByCamera] = useState<
    Record<string, DetectionOverlayBox[]>
  >({});

  const { data: entitlements } = useQuery({
    queryKey: ['org-entitlements'],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<EntitlementsResponse>('/org/entitlements'),
  });

  const { data: cameras = [], isLoading } = useQuery({
    queryKey: ['cameras'],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<CameraItem[]>('/cameras'),
  });

  const { data: yellowZones = [] } = useQuery({
    queryKey: ['yellow-zones'],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<YellowZoneItem[]>('/fireguard/yellow-zones').catch(() => []),
  });

  useEffect(() => {
    if (!accessToken) return;
    const socket = io(`${WS_BASE}/events`, {
      auth: { token: accessToken },
    });

    const boxesByCamSlug = new Map<string, Map<string, { boxes: DetectionOverlayBox[]; ts: number }>>();
    const lastLocalAtByCam = new Map<string, number>();

    const applyDetections = (cameraId: string, incoming: DetectionOverlayBox[], isLocal: boolean) => {
      if (!activeRef.current) return;
      const now = Date.now();
      if (!isLocal && now - (lastLocalAtByCam.get(cameraId) ?? 0) < 2000) {
        return;
      }
      if (isLocal) {
        lastLocalAtByCam.set(cameraId, now);
        setLiveBoxesByCamera((prev) => ({
          ...prev,
          [cameraId]: incoming,
        }));
        return;
      }
      const camMap = boxesByCamSlug.get(cameraId) ?? new Map();
      boxesByCamSlug.set(cameraId, camMap);
      const grouped = new Map<string, DetectionOverlayBox[]>();
      for (const d of incoming) {
        const slug = d.modelSlug || 'default';
        const list = grouped.get(slug) ?? [];
        list.push(d);
        grouped.set(slug, list);
      }
      for (const [slug, list] of grouped.entries()) {
        camMap.set(slug, { boxes: list, ts: now });
      }
      for (const [slug, entry] of camMap.entries()) {
        if (now - entry.ts > 1200) camMap.delete(slug);
      }
      const merged = Array.from(camMap.values()).flatMap((e) => e.boxes);
      setLiveBoxesByCamera((prev) => ({
        ...prev,
        [cameraId]: merged,
      }));
    };

    socket.on(
      'live.detections',
      (evt: { cameraId: string; detections?: DetectionOverlayBox[] }) => {
        applyDetections(evt.cameraId, evt.detections ?? [], false);
      },
    );

    let localWs: WebSocket | null = null;
    try {
      const aiWsBase = (process.env.NEXT_PUBLIC_AI_ENGINE_WS_URL ?? 'ws://127.0.0.1:8000').replace(/\/+$/, '');
      localWs = new WebSocket(`${aiWsBase}/ws/boxes/all`);
      localWs.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(msg.data) as { cameraId?: string; detections?: DetectionOverlayBox[] };
          if (parsed.cameraId) {
            applyDetections(parsed.cameraId, parsed.detections ?? [], true);
          }
        } catch {
          // ignore malformed local packet
        }
      };
    } catch {
      localWs = null;
    }

    const expiryTimer = setInterval(() => {
      if (!activeRef.current) return;
      const now = Date.now();
      for (const [camId, camMap] of boxesByCamSlug.entries()) {
        if (now - (lastLocalAtByCam.get(camId) ?? 0) < 2000) continue;
        let changed = false;
        for (const [slug, entry] of camMap.entries()) {
          if (now - entry.ts > 1200) {
            camMap.delete(slug);
            changed = true;
          }
        }
        if (changed) {
          const merged = Array.from(camMap.values()).flatMap((e) => e.boxes);
          setLiveBoxesByCamera((prev) => ({ ...prev, [camId]: merged }));
        }
      }
    }, 600);

    socket.on(
      'event.created',
      (evt: { cameraId: string; metadata?: { detections?: DetectionOverlayBox[] } }) => {
        const dets = evt.metadata?.detections;
        if (dets && dets.length > 0 && evt.metadata?.detections?.[0]?.severity !== 'LOW') {
          setBoxesByCamera((prev) => ({ ...prev, [evt.cameraId]: dets }));
          setTimeout(() => {
            setBoxesByCamera((prev) => ({ ...prev, [evt.cameraId]: [] }));
          }, 2500);
        }
      },
    );

    return () => {
      clearInterval(expiryTimer);
      localWs?.close();
      socket.disconnect();
    };
  }, [accessToken]);

  const permittedModels = entitlements?.enabledModels ?? [];
  const permittedSlugs =
    entitlements?.enabledModels !== undefined
      ? new Set(permittedModels.map((m) => m.slug))
      : null;

  const legendItems = permittedModels
    .map((m) => MODEL_LEGEND_INFO[m.slug] ?? { label: m.name, dotClass: 'bg-purple-400' });

  return (
    <div className={active ? 'space-y-6' : 'hidden'} aria-hidden={!active}>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Live Monitoring</h1>
        <p className="text-sm text-[var(--muted)]">
          Always-on WebRTC / HLS streams with per-camera AI bounding box controls
        </p>
        {legendItems.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]">
            {legendItems.map((item, idx) => (
              <span key={idx} className="inline-flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${item.dotClass}`} />
                {item.label}
              </span>
            ))}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="text-sm text-[var(--muted)]">Loading authorized camera feeds...</div>
      ) : cameras.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">
          No authorized cameras available for live monitoring.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {cameras.map((cam) => {
            const camZones: LiveZonePolygon[] = yellowZones
              .filter((z) => z.cameraId === cam.id)
              .map((z) => ({
                name: z.name,
                zoneType: z.zoneType,
                points: (z.polygonJson ?? z.polygon ?? []) as { x: number; y: number }[],
              }))
              .filter((z) => z.points.length >= 3);
            return (
              <CameraStreamCard
                key={cam.id}
                camera={cam}
                detections={[
                  ...(liveBoxesByCamera[cam.id] ?? []),
                  ...(boxesByCamera[cam.id] ?? []),
                ]}
                zones={camZones}
                permittedSlugs={permittedSlugs}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
