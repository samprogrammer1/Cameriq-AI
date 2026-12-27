'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Camera as CameraIcon, Cpu, Pause, Play, Plus, Radar, RefreshCw, Trash2 } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api-client';

interface SiteItem {
  id: string;
  name: string;
}

interface CameraItem {
  id: string;
  name: string;
  cameraType: string;
  ipAddress: string | null;
  streamStatus: string;
  aiStatus: string;
  maskedRtspUrl: string;
  site: SiteItem;
}

const createCameraSchema = z.object({
  name: z.string().min(2, 'Camera name is required'),
  siteId: z.string().uuid('Select a site'),
  cameraType: z.enum(['RTSP', 'ONVIF', 'NVR_CHANNEL', 'LOCAL', 'UPLOAD']),
  rtspUrl: z.string().min(6, 'Valid RTSP/HTTP URL is required'),
  username: z.string().optional(),
  password: z.string().optional(),
  locationLabel: z.string().optional(),
});

type CreateCameraForm = z.infer<typeof createCameraSchema>;

export default function CamerasPage() {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [bulkMode, setBulkMode] = useState<'nvr' | 'csv'>('nvr');
  const [nvrSiteId, setNvrSiteId] = useState('');
  const [nvrPrefix, setNvrPrefix] = useState('Main NVR');
  const [nvrHost, setNvrHost] = useState('');
  const [nvrBrand, setNvrBrand] = useState('HIKVISION');
  const [nvrStartCh, setNvrStartCh] = useState(1);
  const [nvrEndCh, setNvrEndCh] = useState(16);
  const [nvrUsername, setNvrUsername] = useState('admin');
  const [nvrPassword, setNvrPassword] = useState('');
  const [csvText, setCsvText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: cameras = [], isLoading } = useQuery({
    queryKey: ['cameras'],
    queryFn: () => apiFetch<CameraItem[]>('/cameras'),
  });

  const { data: sites = [] } = useQuery({
    queryKey: ['org-sites'],
    queryFn: () => apiFetch<SiteItem[]>('/org/sites'),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateCameraForm>({
    resolver: zodResolver(createCameraSchema),
    defaultValues: { cameraType: 'RTSP' },
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateCameraForm) =>
      apiFetch('/cameras', { method: 'POST', body: JSON.stringify(values) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cameras'] });
      queryClient.invalidateQueries({ queryKey: ['org-overview'] });
      reset();
      setShowAdd(false);
      setFeedback('Camera registered with encrypted credentials.');
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to add camera'),
  });

  const testMutation = useMutation({
    mutationFn: (cameraId: string) =>
      apiFetch<{ reachable: boolean; message: string }>(`/cameras/${cameraId}/test-connection`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['cameras'] });
      setFeedback(res.message);
    },
  });

  const pauseMutation = useMutation({
    mutationFn: ({ cameraId, pause }: { cameraId: string; pause: boolean }) =>
      apiFetch(`/cameras/${cameraId}`, {
        method: 'PATCH',
        body: JSON.stringify({ aiStatus: pause ? 'PAUSED' : 'ACTIVE' }),
      }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['cameras'] });
      setFeedback(vars.pause ? 'Camera monitoring paused.' : 'Camera monitoring resumed.');
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to update camera'),
  });

  const deleteMutation = useMutation({
    mutationFn: (cameraId: string) => apiFetch(`/cameras/${cameraId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cameras'] });
      queryClient.invalidateQueries({ queryKey: ['org-overview'] });
    },
  });

  const onvifMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ count: number; devices: Array<{ address: string }> }>('/cameras/discover/onvif', {
        method: 'POST',
      }),
    onSuccess: (res) => {
      setFeedback(`ONVIF discovery finished: ${res.count} device(s) found on local subnet.`);
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'ONVIF discovery failed'),
  });

  const bulkNvrMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ createdCount: number; failedCount: number }>('/cameras/bulk/nvr', {
        method: 'POST',
        body: JSON.stringify({
          siteId: nvrSiteId || sites[0]?.id,
          namePrefix: nvrPrefix,
          host: nvrHost,
          brand: nvrBrand,
          startChannel: Number(nvrStartCh),
          endChannel: Number(nvrEndCh),
          username: nvrUsername || undefined,
          password: nvrPassword || undefined,
          useSubStream: true,
        }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['cameras'] });
      queryClient.invalidateQueries({ queryKey: ['org-overview'] });
      setShowBulk(false);
      setFeedback(`NVR Bulk Import complete: ${res.createdCount} channel(s) added, ${res.failedCount} failed.`);
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Bulk NVR import failed'),
  });

  const bulkCsvMutation = useMutation({
    mutationFn: () => {
      const lines = csvText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const parsed = lines.map((line) => {
        const [name, rtspUrl, username, password] = line.split(',').map((s) => s.trim());
        return { name, rtspUrl, username: username || undefined, password: password || undefined };
      });
      return apiFetch<{ createdCount: number; failedCount: number }>('/cameras/bulk', {
        method: 'POST',
        body: JSON.stringify({ siteId: nvrSiteId || sites[0]?.id, cameras: parsed }),
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['cameras'] });
      queryClient.invalidateQueries({ queryKey: ['org-overview'] });
      setShowBulk(false);
      setCsvText('');
      setFeedback(`CSV Bulk Import complete: ${res.createdCount} camera(s) added, ${res.failedCount} failed.`);
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Bulk CSV import failed'),
  });

  const quickCreateSiteMutation = useMutation({
    mutationFn: () =>
      apiFetch<SiteItem>('/org/sites', {
        method: 'POST',
        body: JSON.stringify({ name: 'Main Site', timezone: 'UTC' }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-sites'] });
      setFeedback('Created "Main Site". You can now select it and save your camera.');
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to create site'),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Cameras</h1>
          <p className="text-sm text-[var(--muted)]">
            Connect IP cameras, ONVIF streams, and DVR/NVR channels securely
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onvifMutation.mutate()}
            disabled={onvifMutation.isPending}
            className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm hover:bg-[var(--border)]/40"
          >
            <Radar className="h-4 w-4" />
            {onvifMutation.isPending ? 'Scanning...' : 'ONVIF Discovery'}
          </button>
          <button
            onClick={() => {
              setShowBulk((v) => !v);
              setShowAdd(false);
            }}
            className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm hover:bg-[var(--border)]/40"
          >
            Bulk Import (NVR / CSV)
          </button>
          <button
            onClick={() => {
              setShowAdd((v) => !v);
              setShowBulk(false);
            }}
            className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Add Camera
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm">
          {feedback}
        </div>
      )}

      {showBulk && (
        <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
            <button
              type="button"
              onClick={() => setBulkMode('nvr')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                bulkMode === 'nvr' ? 'bg-[var(--accent)] text-white' : 'border border-[var(--border)]'
              }`}
            >
              NVR / DVR Channels (1–64)
            </button>
            <button
              type="button"
              onClick={() => setBulkMode('csv')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                bulkMode === 'csv' ? 'bg-[var(--accent)] text-white' : 'border border-[var(--border)]'
              }`}
            >
              CSV Paste (Multiple IP Cameras)
            </button>
          </div>

          {bulkMode === 'nvr' ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <select
                value={nvrSiteId || sites[0]?.id || ''}
                onChange={(e) => setNvrSiteId(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                value={nvrPrefix}
                onChange={(e) => setNvrPrefix(e.target.value)}
                placeholder="NVR Name Prefix (e.g. Factory NVR)"
                className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
              />
              <input
                value={nvrHost}
                onChange={(e) => setNvrHost(e.target.value)}
                placeholder="NVR IP (e.g. 192.168.1.100)"
                className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
              />
              <select
                value={nvrBrand}
                onChange={(e) => setNvrBrand(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
              >
                <option value="HIKVISION">Hikvision</option>
                <option value="DAHUA">Dahua</option>
                <option value="CP_PLUS">CP Plus</option>
                <option value="UNIVIEW">Uniview</option>
                <option value="GENERIC">Generic RTSP</option>
              </select>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={128}
                  value={nvrStartCh}
                  onChange={(e) => setNvrStartCh(Number(e.target.value))}
                  placeholder="Start CH"
                  className="w-1/2 rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={1}
                  max={128}
                  value={nvrEndCh}
                  onChange={(e) => setNvrEndCh(Number(e.target.value))}
                  placeholder="End CH"
                  className="w-1/2 rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={nvrUsername}
                  onChange={(e) => setNvrUsername(e.target.value)}
                  placeholder="Username"
                  className="w-1/2 rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                />
                <input
                  type="password"
                  value={nvrPassword}
                  onChange={(e) => setNvrPassword(e.target.value)}
                  placeholder="Password"
                  className="w-1/2 rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end md:col-span-3">
                <button
                  type="button"
                  onClick={() => bulkNvrMutation.mutate()}
                  disabled={!nvrHost.trim() || bulkNvrMutation.isPending}
                  className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
                >
                  {bulkNvrMutation.isPending ? 'Importing Channels...' : `Import Channels ${nvrStartCh}–${nvrEndCh}`}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={4}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={'Gate 1,rtsp://192.168.1.51:554/stream1,admin,pass123\nWarehouse 2,rtsp://192.168.1.52:554/stream1,admin,pass123'}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent p-3 font-mono text-xs"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => bulkCsvMutation.mutate()}
                  disabled={!csvText.trim() || bulkCsvMutation.isPending}
                  className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
                >
                  {bulkCsvMutation.isPending ? 'Importing CSV...' : 'Import All Cameras'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleSubmit((v) => createMutation.mutate(v))}
          className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 md:grid-cols-2"
        >
          <div>
            <label className="mb-1 block text-xs font-medium">Camera Name</label>
            <input
              {...register('name')}
              placeholder="Main Gate ANPR"
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
            {errors.name && <p className="mt-1 text-xs text-red-400">{errors.name.message}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Site</label>
            {sites.length === 0 ? (
              <button
                type="button"
                onClick={() => quickCreateSiteMutation.mutate()}
                disabled={quickCreateSiteMutation.isPending}
                className="w-full rounded-lg border border-dashed border-[var(--accent)] px-3 py-2 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)]/10"
              >
                {quickCreateSiteMutation.isPending ? 'Creating Main Site...' : '+ Create Default "Main Site"'}
              </button>
            ) : (
              <select
                {...register('siteId')}
                defaultValue={sites[0]?.id}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
              >
                <option value="">Select site...</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            {errors.siteId && <p className="mt-1 text-xs text-red-400">{errors.siteId.message}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Connection Type</label>
            <select
              {...register('cameraType')}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            >
              <option value="RTSP">RTSP URL</option>
              <option value="ONVIF">ONVIF Camera</option>
              <option value="NVR_CHANNEL">DVR / NVR Channel</option>
              <option value="LOCAL">Local Stream</option>
              <option value="UPLOAD">Uploaded Video</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">RTSP / Stream URL</label>
            <input
              {...register('rtspUrl')}
              placeholder="rtsp://192.168.1.50:554/stream1"
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
            {errors.rtspUrl && <p className="mt-1 text-xs text-red-400">{errors.rtspUrl.message}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Username (encrypted at rest)</label>
            <input
              {...register('username')}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Password (encrypted at rest)</label>
            <input
              type="password"
              {...register('password')}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 md:col-span-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || createMutation.isPending}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white"
            >
              {createMutation.isPending ? 'Saving...' : 'Save Camera'}
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="text-sm text-[var(--muted)]">Loading cameras...</div>
      ) : cameras.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <CameraIcon className="mx-auto h-8 w-8 text-[var(--muted)]" />
          <p className="mt-2 text-sm font-medium">No authorized cameras found</p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Click &quot;Add Camera&quot; to register an RTSP, ONVIF, or NVR stream.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] text-xs uppercase text-[var(--muted)]">
              <tr>
                <th className="px-4 py-3">Camera</th>
                <th className="px-4 py-3">Site</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Stream URL (Masked)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {cameras.map((cam) => (
                <tr key={cam.id}>
                  <td className="px-4 py-3 font-medium">{cam.name}</td>
                  <td className="px-4 py-3 text-[var(--muted)]">{cam.site?.name}</td>
                  <td className="px-4 py-3">{cam.cameraType}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--muted)]">
                    {cam.maskedRtspUrl}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          cam.streamStatus === 'ONLINE'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-slate-500/15 text-slate-400'
                        }`}
                      >
                        {cam.streamStatus}
                      </span>
                      {cam.aiStatus === 'PAUSED' && (
                        <span className="inline-flex rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-400">
                          PAUSED
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() =>
                          pauseMutation.mutate({
                            cameraId: cam.id,
                            pause: cam.aiStatus !== 'PAUSED',
                          })
                        }
                        className={`rounded border px-2 py-1 text-xs font-medium inline-flex items-center gap-1 ${
                          cam.aiStatus === 'PAUSED'
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'
                            : 'border-amber-500/40 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20'
                        }`}
                        title={cam.aiStatus === 'PAUSED' ? 'Resume Camera' : 'Pause Camera'}
                      >
                        {cam.aiStatus === 'PAUSED' ? (
                          <>
                            <Play className="h-3 w-3" /> Resume
                          </>
                        ) : (
                          <>
                            <Pause className="h-3 w-3" /> Pause
                          </>
                        )}
                      </button>
                      <Link
                        href={`/dashboard/cameras/${cam.id}/ai`}
                        className="rounded border border-[var(--border)] p-1.5 hover:bg-[var(--border)]/40"
                        title="Configure AI Models & Zones"
                      >
                        <Cpu className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        onClick={() => testMutation.mutate(cam.id)}
                        className="rounded border border-[var(--border)] p-1.5 hover:bg-[var(--border)]/40"
                        title="Test Connection"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => deleteMutation.mutate(cam.id)}
                        className="rounded border border-[var(--border)] p-1.5 text-red-400 hover:bg-red-500/10"
                        title="Delete Camera"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
