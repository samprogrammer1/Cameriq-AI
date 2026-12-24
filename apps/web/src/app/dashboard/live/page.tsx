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
  streamStatus: string;
  site: { name: string };
}

interface StreamTokenResponse {
  hlsUrl: string;
  webrtcUrl: string;
  expiresInSec: number;
}

const WS_BASE = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000';

function CameraStreamCard({
  camera,
  detections,
}: {
  camera: CameraItem;
  detections: DetectionOverlayBox[];
}) {
  const [urls, setUrls] = useState<{ hls: string | null; webrtc: string | null }>({
    hls: null,
    webrtc: null,
  });

  useEffect(() => {
    let active = true;
    apiFetch<StreamTokenResponse>(`/cameras/${camera.id}/stream-token`, { method: 'POST' })
      .then((res) => {
        if (active) setUrls({ hls: res.hlsUrl, webrtc: res.webrtcUrl });
      })
      .catch(() => {
        if (active) setUrls({ hls: null, webrtc: null });
      });
    return () => {
      active = false;
    };
  }, [camera.id]);

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <HlsPlayer
        src={urls.hls}
        webrtcSrc={urls.webrtc}
        cameraName={camera.name}
        detections={detections}
      />
      <div className="flex items-center justify-between px-4 py-3">
        <div>
          <p className="text-sm font-medium">{camera.name}</p>
          <p className="text-xs text-[var(--muted)]">{camera.site?.name}</p>
        </div>
        <div className="flex items-center gap-2">
          {detections.length > 0 && (
            <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-medium text-red-400">
              {detections.length} AI box
            </span>
          )}
          <span className="rounded-full bg-[var(--border)] px-2 py-0.5 text-xs">
            {camera.streamStatus}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function LiveMonitoringPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [boxesByCamera, setBoxesByCamera] = useState<Record<string, DetectionOverlayBox[]>>({});

  const { data: cameras = [], isLoading } = useQuery({
    queryKey: ['cameras'],
    queryFn: () => apiFetch<CameraItem[]>('/cameras'),
  });

  useEffect(() => {
    if (!accessToken) return;
    const socket = io(`${WS_BASE}/events`, {
      auth: { token: accessToken },
    });

    socket.on(
      'event.created',
      (evt: { cameraId: string; metadata?: { detections?: DetectionOverlayBox[] } }) => {
        const dets = evt.metadata?.detections;
        if (dets && dets.length > 0) {
          setBoxesByCamera((prev) => ({ ...prev, [evt.cameraId]: dets }));
          setTimeout(() => {
            setBoxesByCamera((prev) => ({ ...prev, [evt.cameraId]: [] }));
          }, 15000);
        }
      },
    );

    return () => {
      socket.disconnect();
    };
  }, [accessToken]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Live Monitoring</h1>
        <p className="text-sm text-[var(--muted)]">
          Instant WebRTC / HLS streams with color-coded AI bounding boxes (Fire=Red, Person=Green, Vehicle=Blue, PPE=Amber)
        </p>
      </div>

      {isLoading ? (
        <div className="text-sm text-[var(--muted)]">Loading authorized camera feeds...</div>
      ) : cameras.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">
          No authorized cameras available for live monitoring.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {cameras.map((cam) => (
            <CameraStreamCard
              key={cam.id}
              camera={cam}
              detections={boxesByCamera[cam.id] ?? []}
            />
          ))}
        </div>
      )}
    </div>
  );
}
