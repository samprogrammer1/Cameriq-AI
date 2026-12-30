'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, Shield } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api-client';

interface SiteItem {
  id: string;
  name: string;
  timezone: string;
  address?: string | null;
  _count?: { cameras: number };
}

interface ZoneItem {
  id: string;
  name: string;
  zoneType: string;
  minOverlapPct: number;
  maxDurationSec: number;
  camera?: { name: string };
}

export default function SitesAndZonesPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [address, setAddress] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: sites = [], isLoading } = useQuery({
    queryKey: ['org-sites'],
    queryFn: () => apiFetch<SiteItem[]>('/org/sites'),
  });

  const { data: zones = [] } = useQuery({
    queryKey: ['yellow-zones'],
    queryFn: () => apiFetch<ZoneItem[]>('/fireguard/yellow-zones').catch(() => []),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/org/sites', {
        method: 'POST',
        body: JSON.stringify({ name, timezone, address: address || undefined }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-sites'] });
      setName('');
      setAddress('');
      setFeedback('Site created successfully.');
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to create site'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Sites &amp; Zones</h1>
        <p className="text-sm text-[var(--muted)]">
          Manage plant/facility sites and inspect active camera monitoring zones
        </p>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm">
          {feedback}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) createMutation.mutate();
        }}
        className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 md:grid-cols-4"
      >
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Site Name (e.g. Plant B - Pune)"
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
        />
        <input
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          placeholder="Timezone (e.g. Asia/Kolkata)"
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
        />
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Address (optional)"
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white"
        >
          <Plus className="h-4 w-4" />
          Add Site
        </button>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {isLoading ? (
          <p className="text-sm text-[var(--muted)]">Loading sites...</p>
        ) : (
          sites.map((s) => (
            <div key={s.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="font-semibold">{s.name}</h2>
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">Timezone: {s.timezone}</p>
              {s.address && <p className="mt-0.5 text-xs text-[var(--muted)]">{s.address}</p>}
            </div>
          ))
        )}
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="mb-3 flex items-center gap-2">
          <Shield className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="font-semibold">Configured Monitoring Zones ({zones.length})</h2>
        </div>
        {zones.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No polygon zones configured yet.</p>
        ) : (
          <div className="space-y-2">
            {zones.map((z) => (
              <div
                key={z.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] px-4 py-2.5 text-sm"
              >
                <div>
                  <span className="font-medium">{z.name}</span>
                  <span className="ml-2 text-xs text-[var(--muted)]">
                    {z.camera?.name ?? 'Camera'} · {z.zoneType}
                  </span>
                </div>
                <span className="text-xs text-[var(--muted)]">
                  Overlap ≥ {z.minOverlapPct}% · Dwell ≥ {z.maxDurationSec}s
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
