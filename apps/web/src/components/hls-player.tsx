'use client';

import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { WifiOff } from 'lucide-react';

export interface DetectionOverlayBox {
  label: string;
  modelSlug?: string;
  confidence: number;
  severity?: string;
  riskLevel?: string;
  bbox: { x1: number; y1: number; x2: number; y2: number };
}

export interface LiveZonePolygon {
  name: string;
  zoneType?: string;
  points: { x: number; y: number }[];
}

interface HlsPlayerProps {
  src: string | null;
  webrtcSrc?: string | null;
  cameraName: string;
  detections?: DetectionOverlayBox[];
  zones?: LiveZonePolygon[];
  controls?: boolean;
}

function getBoxColor(det: DetectionOverlayBox): string {
  const risk = (det.riskLevel ?? '').toUpperCase();
  const sev = (det.severity ?? '').toUpperCase();
  const key = `${det.label} ${det.modelSlug ?? ''}`.toLowerCase();
  if (key.includes('car') || key.includes('truck') || key.includes('vehicle') || key.includes('plate'))
    return '#3b82f6';
  if (risk === 'LOW_FLAME' || sev === 'LOW' || sev === 'MEDIUM') return '#22c55e';
  if (key.includes('fire') || key.includes('smoke') || sev === 'HIGH' || sev === 'CRITICAL')
    return '#ef4444';
  if (key.includes('person') || key.includes('fall')) return '#10b981';
  if (key.includes('ppe') || key.includes('helmet') || key.includes('vest')) return '#f59e0b';
  return '#a855f7';
}

export function HlsPlayer({
  src,
  webrtcSrc,
  cameraName,
  detections = [],
  zones = [],
  controls = true,
}: HlsPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'playing' | 'error'>('loading');
  const [transport, setTransport] = useState<'webrtc' | 'hls' | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (status !== 'error') return;
    const timer = setTimeout(() => setRetryTick((t) => t + 1), 4000);
    return () => clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || (!src && !webrtcSrc)) {
      setStatus('loading');
      return;
    }

    let cancelled = false;
    let hls: Hls | null = null;
    let pc: RTCPeerConnection | null = null;

    const startHlsFallback = () => {
      if (cancelled || !src) {
        if (!cancelled) setStatus('error');
        return;
      }
      if (Hls.isSupported()) {
        hls = new Hls({
          lowLatencyMode: true,
          liveSyncDurationCount: 1,
          liveMaxLatencyDurationCount: 2,
          maxBufferLength: 2,
          manifestLoadingMaxRetry: 8,
          manifestLoadingRetryDelay: 500,
          levelLoadingMaxRetry: 8,
          fragLoadingMaxRetry: 8,
        });
        hls.loadSource(src);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (cancelled) return;
          setTransport('hls');
          setStatus('playing');
          video.play().catch(() => undefined);
        });
        hls.on(Hls.Events.ERROR, (_evt, data) => {
          if (data.fatal && !cancelled) {
            setStatus('error');
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = src;
        video.addEventListener('loadedmetadata', () => {
          if (cancelled) return;
          setTransport('hls');
          setStatus('playing');
          video.play().catch(() => undefined);
        });
      } else {
        setStatus('error');
      }
    };

    const startWebRtc = async () => {
      if (!webrtcSrc || typeof RTCPeerConnection === 'undefined') {
        startHlsFallback();
        return;
      }
      let webrtcWatchdog: ReturnType<typeof setTimeout> | null = null;
      try {
        pc = new RTCPeerConnection();
        pc.addTransceiver('video', { direction: 'recvonly' });
        pc.addTransceiver('audio', { direction: 'recvonly' });

        pc.ontrack = (evt) => {
          if (cancelled) return;
          if (video.srcObject !== evt.streams[0]) {
            video.srcObject = evt.streams[0];
            video.onloadeddata = () => {
              if (cancelled) return;
              if (webrtcWatchdog) {
                clearTimeout(webrtcWatchdog);
                webrtcWatchdog = null;
              }
              setTransport('webrtc');
              setStatus('playing');
            };
            video.play().catch(() => undefined);
          }
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const res = await fetch(webrtcSrc, {
          method: 'POST',
          headers: { 'Content-Type': 'application/sdp' },
          body: offer.sdp,
        });
        if (!res.ok) throw new Error(`WHEP HTTP ${res.status}`);

        const answerSdp = await res.text();
        if (cancelled) return;
        await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

        // If WebRTC UDP media port (8189) is blocked and no video frames arrive within 2s, fall back to HLS
        webrtcWatchdog = setTimeout(() => {
          if (cancelled) return;
          if (video.videoWidth === 0 || video.readyState < 2) {
            pc?.close();
            pc = null;
            video.srcObject = null;
            startHlsFallback();
          }
        }, 2000);
      } catch {
        if (webrtcWatchdog) clearTimeout(webrtcWatchdog);
        pc?.close();
        pc = null;
        video.srcObject = null;
        startHlsFallback();
      }
    };

    setStatus('loading');
    startWebRtc();

    return () => {
      cancelled = true;
      pc?.close();
      hls?.destroy();
    };
  }, [src, webrtcSrc, retryTick]);

  const hasDanger = detections.some(
    (d) =>
      (d.riskLevel ?? '').toUpperCase() === 'DANGER' ||
      (d.severity ?? '').toUpperCase() === 'HIGH' ||
      (d.severity ?? '').toUpperCase() === 'CRITICAL',
  );
  const hasFire = detections.some((d) => {
    const k = `${d.label} ${d.modelSlug ?? ''}`.toLowerCase();
    return k.includes('fire') || k.includes('smoke');
  });
  const hasPpeViolation = detections.some((d) =>
    d.label.toLowerCase().includes('without'),
  );
  const hasZoneAlert = detections.some((d) =>
    (d.modelSlug ?? '').toLowerCase().includes('yellow-guard'),
  );
  const showBanner = hasDanger || hasFire || hasZoneAlert;

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        controls={controls}
        aria-label={`Live stream for ${cameraName}`}
        className="h-full w-full object-fill"
      />

      {(zones.length > 0 || detections.length > 0) && (
        <>
          {showBanner && (
            <div className="pointer-events-none absolute inset-x-0 top-2 z-20 flex justify-center">
              {hasDanger ? (
                <span className="rounded bg-red-600/95 px-3 py-1 text-[11px] font-bold tracking-wide text-white shadow-lg">
                  {hasFire
                    ? 'DANGER: FIRE DETECTED'
                    : hasPpeViolation
                      ? 'DANGER: NO HELMET DETECTED'
                      : 'DANGER: ZONE INTRUSION DETECTED'}
                </span>
              ) : (
                <span className="rounded bg-emerald-600/90 px-3 py-1 text-[11px] font-semibold tracking-wide text-white shadow">
                  {hasFire ? 'SMALL FLAME · MONITORING' : 'ZONE OBSTRUCTION · MONITORING'}
                </span>
              )}
            </div>
          )}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
          >
            {zones.map((z, idx) => {
              const pts = z.points.map((p) => `${p.x * 100},${p.y * 100}`).join(' ');
              const zType = (z.zoneType ?? '').toUpperCase();
              const isRedZone =
                hasDanger ||
                zType === 'RESTRICTED' ||
                zType === 'EMERGENCY_EXIT' ||
                zType === 'NO_STORAGE' ||
                z.name.toLowerCase().includes('red');
              const zColor = isRedZone ? '#ef4444' : '#22c55e';
              return (
                <polygon
                  key={`live-zone-${idx}`}
                  points={pts}
                  fill={isRedZone ? 'rgba(239, 68, 68, 0.16)' : 'rgba(34, 197, 94, 0.10)'}
                  stroke={zColor}
                  strokeWidth="0.65"
                />
              );
            })}
            {detections.map((det, idx) => {
              const color = getBoxColor(det);
              const isDanger = color === '#ef4444';
              const tag = det.riskLevel ? (isDanger ? ' DANGER' : ' MONITORING') : '';
              const x = det.bbox.x1 * 100;
              const y = det.bbox.y1 * 100;
              const w = Math.max(2, (det.bbox.x2 - det.bbox.x1) * 100);
              const h = Math.max(2, (det.bbox.y2 - det.bbox.y1) * 100);
              const labelStr = `#${idx + 1} ${det.label.toUpperCase()} ${(det.confidence * 100).toFixed(0)}%${tag}`;
              return (
                <g key={idx}>
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    fill={isDanger ? 'rgba(239, 68, 68, 0.16)' : 'rgba(34, 197, 94, 0.10)'}
                    stroke={color}
                    strokeWidth="0.7"
                  />
                  <rect
                    x={x}
                    y={Math.max(0, y - 4.5)}
                    width={Math.min(60, Math.max(22, labelStr.length * 1.9 + 4))}
                    height="4.5"
                    fill={color}
                  />
                  <text
                    x={x + 0.8}
                    y={Math.max(3.2, y - 1.2)}
                    fill="#ffffff"
                    fontSize="2.5"
                    fontWeight="bold"
                  >
                    {labelStr}
                  </text>
                </g>
              );
            })}
          </svg>
        </>
      )}

      {transport && status === 'playing' && (
        <span className="absolute left-2 top-2 z-20 rounded bg-black/70 px-2 py-0.5 text-[10px] font-medium uppercase text-emerald-400">
          {transport === 'webrtc' ? 'WebRTC · Instant' : 'HLS'}
        </span>
      )}
      {status === 'loading' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 text-xs text-slate-300">
          Connecting to stream...
        </div>
      )}
      {status === 'error' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/85 text-xs text-slate-400">
          <WifiOff className="h-5 w-5 text-slate-500" />
          <span>Stream unavailable (ensure MediaMTX &amp; camera RTSP are active)</span>
        </div>
      )}
    </div>
  );
}
