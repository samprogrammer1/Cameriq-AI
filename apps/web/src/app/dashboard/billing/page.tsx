'use client';

import { useQuery } from '@tanstack/react-query';
import { CreditCard } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

interface BillingResponse {
  subscription: {
    planCode: string;
    status: string;
    maxCameras: number;
    maxAiModelsPerCam: number;
    storageGbLimit: number;
  } | null;
  usage: {
    activeCameras: number;
    totalEvents: number;
  };
}

export default function BillingPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['billing-subscription'],
    queryFn: () => apiFetch<BillingResponse>('/billing/subscription'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Subscription &amp; Usage</h1>
        <p className="text-sm text-[var(--muted)]">
          Configurable plan limits for cameras, AI models, and storage
        </p>
      </div>

      {isLoading ? (
        <div className="text-sm text-[var(--muted)]">Loading subscription...</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center gap-2 text-xs uppercase text-[var(--muted)]">
              <CreditCard className="h-4 w-4 text-[var(--accent)]" />
              Current Plan
            </div>
            <p className="mt-2 text-2xl font-semibold capitalize">
              {data?.subscription?.planCode ?? 'self-hosted'}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <p className="text-xs uppercase text-[var(--muted)]">Cameras Used</p>
            <p className="mt-2 text-2xl font-semibold">
              {data?.usage.activeCameras ?? 0} / {data?.subscription?.maxCameras ?? '∞'}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <p className="text-xs uppercase text-[var(--muted)]">Storage Limit</p>
            <p className="mt-2 text-2xl font-semibold">
              {data?.subscription?.storageGbLimit ?? 100} GB
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
