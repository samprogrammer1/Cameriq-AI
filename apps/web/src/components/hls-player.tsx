'use client';

import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { WifiOff } from 'lucide-react';

export interface DetectionOverlayBox {
  label: string;
  modelSlug?: string;
  confidence: number;
  bbox: { x1: number; y1: number; x2: number; y2: number };
}

interface HlsPlayerProps {
  src: string | null;
  webrtcSrc?: string | null;
  cameraName: string;
  detections?: DetectionOverlayBox[];
}

function getBoxColor(label: string, modelSlug?: string): string {
  const key = `${label} ${modelSlug ?? ''}`.toLowerCase();
  if (key.includes('fire') || key.includes('smoke')) return '#ef4444';
  if (key.includes('person') || key.includes('fall')) return '#10b981';
  if (key.includes('car') || key.includes('truck') || key.includes('vehicle') || key.includes('plate'))
    return '#3b82f6';
  if (key.includes('ppe') || key.includes('helmet') || key.includes('vest')) return '#f59e0b';
  return '#a855f7';
}

export function HlsPlayer({ src, webrtcSrc, cameraName, detections = [] }: HlsPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'playing' | 'error'>('loading');
  const [transport, setTransport] = useState<'webrtc' | 'hls' | null>(null);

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
      try {
        pc = new RTCPeerConnection();
        pc.addTransceiver('video', { direction: 'recvonly' });
        pc.addTransceiver('audio', { direction: 'recvonly' });

        pc.ontrack = (evt) => {
          if (cancelled) return;
          if (video.srcObject !== evt.streams[0]) {
            video.srcObject = evt.streams[0];
            setTransport('webrtc');
            setStatus('playing');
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
      } catch {
        pc?.close();
        pc = null;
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
  }, [src, webrtcSrc]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
      <video
        ref={videoRef}
        muted
        playsInline
        controls
        aria-label={`Live stream for ${cameraName}`}
        className="h-full w-full object-cover"
      />

      {detections.length > 0 && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        >
          {detections.map((det, idx) => {
            const color = getBoxColor(det.label, det.modelSlug);
            const x = det.bbox.x1 * 100;
            const y = det.bbox.y1 * 100;
            const w = Math.max(2, (det.bbox.x2 - det.bbox.x1) * 100);
            const h = Math.max(2, (det.bbox.y2 - det.bbox.y1) * 100);
            return (
              <g key={idx}>
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  fill="none"
                  stroke={color}
                  strokeWidth="0.7"
                />
                <rect
                  x={x}
                  y={Math.max(0, y - 4.5)}
                  width={Math.min(45, Math.max(18, det.label.length * 2.5 + 8))}
                  height="4.5"
                  fill={color}
                />
                <text
                  x={x + 0.8}
                  y={Math.max(3.2, y - 1.2)}
                  fill="#ffffff"
                  fontSize="2.8"
                  fontWeight="bold"
                >
                  {det.label.toUpperCase()} {(det.confidence * 100).toFixed(0)}%
                </text>
              </g>
            );
          })}
        </svg>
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
