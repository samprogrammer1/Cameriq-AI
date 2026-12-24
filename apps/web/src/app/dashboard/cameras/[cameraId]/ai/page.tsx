'use client';

import { use, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PolygonZone, ZoneCanvas } from '@/components/zone-canvas';
import { apiFetch, ApiError } from '@/lib/api-client';

interface CameraAiResponse {
  camera: { id: string; name: string; aiStatus: string };
  models: Array<{
    model: { id: string; slug: string; name: string; category: string; description: string | null };
    entitled?: boolean;
    config: {
      enabled: boolean;
      confidenceThreshold: number;
      processingFps: number;
      detectionZones: PolygonZone[];
      exclusionZones: PolygonZone[];
    };
  }>;
}

export default function CameraAiConfigPage({
  params,
}: {
  params: Promise<{ cameraId: string }>;
}) {
  const { cameraId } = use(params);
  const queryClient = useQueryClient();
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['camera-ai-config', cameraId],
    queryFn: () => apiFetch<CameraAiResponse>(`/cameras/${cameraId}/ai-config`),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: {
      modelId: string;
      enabled: boolean;
      confidenceThreshold: number;
      processingFps: number;
      detectionZones: PolygonZone[];
      exclusionZones: PolygonZone[];
    }) =>
      apiFetch(`/cameras/${cameraId}/ai-config/${payload.modelId}`, {
        method: 'PUT',
        body: JSON.stringify({
          enabled: payload.enabled,
          confidenceThreshold: payload.confidenceThreshold,
          processingFps: payload.processingFps,
          detectionZones: payload.detectionZones,
          exclusionZones: payload.exclusionZones,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['camera-ai-config', cameraId] });
      setFeedback('Camera AI configuration saved.');
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to save config'),
  });

  if (isLoading || !data) {
    return <div className="text-sm text-[var(--muted)]">Loading camera AI configuration...</div>;
  }

  const activeEntry =
    data.models.find((m) => m.model.id === selectedModelId) ?? data.models[0];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{data.camera.name} — AI Config</h1>
          <p className="text-sm text-[var(--muted)]">
            AI Status: <span className="font-medium text-[var(--text)]">{data.camera.aiStatus}</span>
          </p>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-3">
          {data.models.map(({ model, entitled, config }) => {
            const isEntitled = entitled !== false;
            return (
              <div
                key={model.id}
                onClick={() => setSelectedModelId(model.id)}
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  activeEntry?.model.id === model.id
                    ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                    : 'border-[var(--border)] bg-[var(--surface)]'
                } ${!isEntitled ? 'opacity-60' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{model.name}</p>
                  {isEntitled ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        saveMutation.mutate({
                          modelId: model.id,
                          enabled: !config.enabled,
                          confidenceThreshold: config.confidenceThreshold,
                          processingFps: config.processingFps,
                          detectionZones: config.detectionZones ?? [],
                          exclusionZones: config.exclusionZones ?? [],
                        });
                      }}
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        config.enabled
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-slate-500/20 text-slate-400'
                      }`}
                    >
                      {config.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  ) : (
                    <span className="rounded-full bg-slate-500/20 px-2.5 py-0.5 text-[11px] font-medium text-slate-400">
                      Not in Plan
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Sensitivity: {Math.round(config.confidenceThreshold * 100)}% · Scan Speed: {config.processingFps}/sec
                </p>
              </div>
            );
          })}
        </div>

        {activeEntry && (
          <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="font-medium">Monitored Areas &amp; Ignore Zones — {activeEntry.model.name}</h2>
              <button
                type="button"
                onClick={() =>
                  saveMutation.mutate({
                    modelId: activeEntry.model.id,
                    enabled: activeEntry.config.enabled,
                    confidenceThreshold: activeEntry.config.confidenceThreshold,
                    processingFps: activeEntry.config.processingFps,
                    detectionZones: activeEntry.config.detectionZones ?? [],
                    exclusionZones: activeEntry.config.exclusionZones ?? [],
                  })
                }
                className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-white"
              >
                Save Zones
              </button>
            </div>

            <ZoneCanvas
              cameraId={cameraId}
              detectionZones={activeEntry.config.detectionZones ?? []}
              exclusionZones={activeEntry.config.exclusionZones ?? []}
              onChangeDetectionZones={(zones) => {
                queryClient.setQueryData<CameraAiResponse>(
                  ['camera-ai-config', cameraId],
                  (old) =>
                    old
                      ? {
                          ...old,
                          models: old.models.map((m) =>
                            m.model.id === activeEntry.model.id
                              ? { ...m, config: { ...m.config, detectionZones: zones } }
                              : m,
                          ),
                        }
                      : old,
                );
              }}
              onChangeExclusionZones={(zones) => {
                queryClient.setQueryData<CameraAiResponse>(
                  ['camera-ai-config', cameraId],
                  (old) =>
                    old
                      ? {
                          ...old,
                          models: old.models.map((m) =>
                            m.model.id === activeEntry.model.id
                              ? { ...m, config: { ...m.config, exclusionZones: zones } }
                              : m,
                          ),
                        }
                      : old,
                );
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
