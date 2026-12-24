'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { AlertTriangle, CheckCircle2, Volume2, VolumeX } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';

const WS_BASE = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000';

interface AlertPayload {
  id: string;
  eventType: string;
  severity: string;
  confidence: number;
  occurredAt: string;
  camera?: { name: string };
}

function playSirenCycle(eventLabel: string, cameraName: string) {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  if (AudioCtx) {
    try {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(750, now + i * 0.45);
        osc.frequency.linearRampToValueAtTime(1150, now + i * 0.45 + 0.22);
        osc.frequency.linearRampToValueAtTime(750, now + i * 0.45 + 0.42);
        gain.gain.setValueAtTime(0.28, now + i * 0.45);
        gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.45 + 0.44);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.45);
        osc.stop(now + i * 0.45 + 0.45);
      }
      setTimeout(() => ctx.close().catch(() => undefined), 1200);
    } catch {
      // Autoplay policy guard
    }
  }

  if ('speechSynthesis' in window && !window.speechSynthesis.speaking) {
    try {
      const utter = new SpeechSynthesisUtterance(
        `Alert! ${eventLabel} on ${cameraName}. Please acknowledge.`,
      );
      utter.rate = 1.05;
      utter.pitch = 1.1;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors
    }
  }
}

export function AlarmListener() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [activeAlert, setActiveAlert] = useState<AlertPayload | null>(null);
  const [muted, setMuted] = useState(false);
  const [acknowledging, setAcknowledging] = useState(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  useEffect(() => {
    if (!accessToken) return;
    const socket = io(`${WS_BASE}/events`, {
      auth: { token: accessToken },
    });

    socket.on('event.created', (payload: AlertPayload) => {
      if (payload.severity === 'CRITICAL' || payload.severity === 'HIGH') {
        setActiveAlert(payload);
      }
    });

    socket.on('event.updated', (payload: AlertPayload & { status?: string }) => {
      if (payload.status && payload.status !== 'NEW') {
        setActiveAlert((curr) => (curr?.id === payload.id ? null : curr));
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [accessToken]);

  // Continuous siren + voice loop until user acknowledges
  useEffect(() => {
    if (!activeAlert || muted) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }

    const label = activeAlert.eventType.replace(/_/g, ' ');
    const camName = activeAlert.camera?.name ?? 'Camera';

    playSirenCycle(label, camName);
    const interval = setInterval(() => {
      if (!mutedRef.current) {
        playSirenCycle(label, camName);
      }
    }, 2800);

    return () => {
      clearInterval(interval);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [activeAlert, muted]);

  const handleAcknowledge = async () => {
    if (!activeAlert) return;
    setAcknowledging(true);
    try {
      await apiFetch(`/events/${activeAlert.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'ACKNOWLEDGED' }),
      });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['org-overview'] });
    } catch {
      // Even if request fails, stop alarm UI
    } finally {
      setAcknowledging(false);
      setActiveAlert(null);
    }
  };

  if (!activeAlert) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/60 bg-red-500/20 px-4 py-3 text-sm text-red-100 shadow-lg">
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-5 w-5 shrink-0 animate-pulse text-red-400" />
        <div>
          <span className="font-semibold uppercase">{activeAlert.eventType.replace(/_/g, ' ')}</span>
          <span className="mx-2 text-red-400">·</span>
          <span>{activeAlert.camera?.name ?? 'Camera'}</span>
          <span className="mx-2 text-red-400">·</span>
          <span className="text-xs">
            {(activeAlert.confidence * 100).toFixed(0)}% confidence ·{' '}
            {new Date(activeAlert.occurredAt).toLocaleTimeString()}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => setMuted((m) => !m)}
          className="flex items-center gap-1 rounded-lg border border-red-400/40 px-2.5 py-1 text-xs hover:bg-red-500/20"
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          {muted ? 'Unmute' : 'Mute'}
        </button>
        <button
          onClick={handleAcknowledge}
          disabled={acknowledging}
          className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {acknowledging ? 'Acknowledging...' : 'Acknowledge Alarm'}
        </button>
      </div>
    </div>
  );
}
