'use client';

import { useQuery } from '@tanstack/react-query';
import { Cpu } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

interface AiModelItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string | null;
  licenseType: string;
  entitled?: boolean;
  versions: Array<{ version: string; runtime: string; defaultConfidence: number }>;
}

export default function AiModelsPage() {
  const { data: models = [], isLoading } = useQuery({
    queryKey: ['ai-models'],
    queryFn: () => apiFetch<AiModelItem[]>('/ai-models'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">AI Models</h1>
        <p className="text-sm text-[var(--muted)]">
          Modular, versioned Computer Vision models permitted under your organization&apos;s package
        </p>
      </div>

      {isLoading ? (
        <div className="text-sm text-[var(--muted)]">Loading AI model catalog...</div>
      ) : models.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">
          No AI models are enabled for your organization. Contact your platform administrator to enable models.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {models.map((m) => {
            const isEntitled = m.entitled !== false;
            return (
              <div
                key={m.id}
                className={`rounded-2xl border bg-[var(--surface)] p-5 shadow-theme-sm ${
                  isEntitled ? 'border-[var(--border)]' : 'border-[var(--border)] opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Cpu className="h-4 w-4 text-[var(--accent)]" />
                    <h2 className="font-semibold">{m.name}</h2>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                      isEntitled
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-slate-500/20 text-slate-400'
                    }`}
                  >
                    {isEntitled ? 'In Plan' : 'Locked'}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[var(--muted)]">{m.description}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-[var(--muted)]">
                  <span>
                    {m.category} · v{m.versions[0]?.version ?? '1.0.0'}
                  </span>
                  <span>Default Conf: {m.versions[0]?.defaultConfidence ?? 0.5}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
