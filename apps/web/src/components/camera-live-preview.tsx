'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { DetectionOverlayBox, HlsPlayer } from '@/components/hls-player';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';

interface CameraItem {
  id: string;
  name: string;
  streamStatus?: string;
}

interface StreamTokenResponse {
  hlsUrl: string;
  webrtcUrl: string;
}

const WS_BASE = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000';

export function CameraLivePreview({
  title = 'Live Camera Monitor',
  selectedCameraId,
  onSelectCameraId,
}: {
  title?: string;
  selectedCameraId?: string;
  onSelectCameraId?: (id: string) => void;
}) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [internalCamId, setInternalCamId] = useState('');
  const [urls, setUrls] = useState<{ hls: string | null; webrtc: string | null }>({
    hls: null,
    webrtc: null,
  });
  const [liveBoxes, setLiveBoxes] = useState<DetectionOverlayBox[]>([]);
  const [alertBoxes, setAlertBoxes] = useState<DetectionOverlayBox[]>([]);

  const { data: cameras = [] } = useQuery({
    queryKey: ['cameras'],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<CameraItem[]>('/cameras'),
  });

  const activeCamId = selectedCameraId || internalCamId || cameras[0]?.id || '';
  const activeCam = cameras.find((c) => c.id === activeCamId);

  useEffect(() => {
    if (!activeCamId) {
      setUrls({ hls: null, webrtc: null });
      return;
    }
    let active = true;
    apiFetch<StreamTokenResponse>(`/cameras/${activeCamId}/stream-token`, { method: 'POST' })
      .then((res) => {
        if (active) setUrls({ hls: res.hlsUrl, webrtc: res.webrtcUrl });
      })
      .catch(() => {
        if (active) setUrls({ hls: null, webrtc: null });
      });
    return () => {
      active = false;
    };
  }, [activeCamId]);

  useEffect(() => {
    if (!accessToken || !activeCamId) return;
    const socket = io(`${WS_BASE}/events`, { auth: { token: accessToken } });

    const boxesBySlug = new Map<string, { boxes: DetectionOverlayBox[]; ts: number }>();
    let lastLocalAt = 0;

    const applyDetections = (incoming: DetectionOverlayBox[], isLocal: boolean) => {
      const now = Date.now();
      if (!isLocal && now - lastLocalAt < 2000) return;
      if (isLocal) {
        lastLocalAt = now;
        setLiveBoxes(incoming);
        return;
      }
      const grouped = new Map<string, DetectionOverlayBox[]>();
      for (const d of incoming) {
        const slug = d.modelSlug || 'default';
        const list = grouped.get(slug) ?? [];
        list.push(d);
        grouped.set(slug, list);
      }
      for (const [slug, list] of grouped.entries()) {
        boxesBySlug.set(slug, { boxes: list, ts: now });
      }
      for (const [slug, entry] of boxesBySlug.entries()) {
        if (now - entry.ts > 1200) boxesBySlug.delete(slug);
      }
      setLiveBoxes(Array.from(boxesBySlug.values()).flatMap((e) => e.boxes));
    };

    socket.on(
      'live.detections',
      (evt: { cameraId: string; detections?: DetectionOverlayBox[] }) => {
        if (evt.cameraId !== activeCamId) return;
        applyDetections(evt.detections ?? [], false);
      },
    );

    let localWs: WebSocket | null = null;
    try {
      const aiWsBase = (process.env.NEXT_PUBLIC_AI_ENGINE_WS_URL ?? 'ws://127.0.0.1:8000').replace(/\/+$/, '');
      localWs = new WebSocket(`${aiWsBase}/ws/boxes/${activeCamId}`);
      localWs.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(msg.data) as { cameraId?: string; detections?: DetectionOverlayBox[] };
          if (parsed.cameraId === activeCamId) {
            applyDetections(parsed.detections ?? [], true);
          }
        } catch {
          // ignore malformed local packet
        }
      };
    } catch {
      localWs = null;
    }

    const expiryTimer = setInterval(() => {
      const now = Date.now();
      if (now - lastLocalAt < 2000) return;
      let changed = false;
      for (const [slug, entry] of boxesBySlug.entries()) {
        if (now - entry.ts > 1200) {
          boxesBySlug.delete(slug);
          changed = true;
        }
      }
      if (changed) {
        setLiveBoxes(Array.from(boxesBySlug.values()).flatMap((e) => e.boxes));
      }
    }, 600);

    socket.on(
      'event.created',
      (evt: { cameraId: string; metadata?: { detections?: DetectionOverlayBox[] } }) => {
        if (evt.cameraId !== activeCamId) return;
        const dets = evt.metadata?.detections;
        if (dets && dets.length > 0 && dets[0]?.severity !== 'LOW') {
          setAlertBoxes(dets);
          setTimeout(() => setAlertBoxes([]), 2500);
        }
      },
    );

    return () => {
      clearInterval(expiryTimer);
      localWs?.close();
      socket.disconnect();
    };
  }, [accessToken, activeCamId]);

  if (cameras.length === 0) return null;

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-medium">{title}</h2>
        <select
          value={activeCamId}
          onChange={(e) => {
            setInternalCamId(e.target.value);
            onSelectCameraId?.(e.target.value);
          }}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm"
        >
          {cameras.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="max-w-2xl">
        <HlsPlayer
          src={urls.hls}
          webrtcSrc={urls.webrtc}
          cameraName={activeCam?.name ?? 'Camera'}
          detections={[...liveBoxes, ...alertBoxes]}
        />
      </div>
    </div>
  );
}
