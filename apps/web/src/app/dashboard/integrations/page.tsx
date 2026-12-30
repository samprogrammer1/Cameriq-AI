'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus, Trash2, Webhook } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
}

interface WebhookItem {
  id: string;
  url: string;
  events: string[];
  enabled: boolean;
}

export default function IntegrationsPage() {
  const queryClient = useQueryClient();
  const [keyName, setKeyName] = useState('');
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState('');

  const { data: apiKeys = [] } = useQuery({
    queryKey: ['api-keys'],
    queryFn: () => apiFetch<ApiKeyItem[]>('/api-keys'),
  });

  const { data: webhooks = [] } = useQuery({
    queryKey: ['webhooks'],
    queryFn: () => apiFetch<WebhookItem[]>('/webhooks'),
  });

  const createKeyMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ apiKey: string }>('/api-keys', {
        method: 'POST',
        body: JSON.stringify({ name: keyName, scopes: ['events:read', 'cameras:read'] }),
      }),
    onSuccess: (res) => {
      setCreatedSecret(res.apiKey);
      setKeyName('');
      queryClient.invalidateQueries({ queryKey: ['api-keys'] });
    },
  });

  const revokeKeyMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api-keys/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['api-keys'] }),
  });

  const createWebhookMutation = useMutation({
    mutationFn: () =>
      apiFetch('/webhooks', {
        method: 'POST',
        body: JSON.stringify({ url: webhookUrl, events: ['event.created'] }),
      }),
    onSuccess: () => {
      setWebhookUrl('');
      queryClient.invalidateQueries({ queryKey: ['webhooks'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Integrations &amp; Developer Platform</h1>
        <p className="text-sm text-[var(--muted)]">
          Manage REST API Keys, HMAC Webhooks, MCP Server access, and ERP/Slack connectors
        </p>
      </div>

      {createdSecret && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs">
          <p className="font-medium text-emerald-400">Copy your new API Key now (shown once):</p>
          <p className="mt-1 font-mono select-all">{createdSecret}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center gap-2 font-medium">
            <KeyRound className="h-4 w-4 text-[var(--accent)]" />
            API Keys
          </div>
          <div className="flex gap-2">
            <input
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="Key name (e.g. ERP Sync)"
              className="flex-1 rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
            <button
              onClick={() => createKeyMutation.mutate()}
              disabled={!keyName.trim()}
              className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-medium text-white disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Create
            </button>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {apiKeys.map((k) => (
              <div key={k.id} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <p className="font-medium">{k.name}</p>
                  <p className="font-mono text-[var(--muted)]">{k.keyPrefix}...</p>
                </div>
                <button
                  onClick={() => revokeKeyMutation.mutate(k.id)}
                  className="text-red-400 hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center gap-2 font-medium">
            <Webhook className="h-4 w-4 text-[var(--accent)]" />
            Webhooks
          </div>
          <div className="flex gap-2">
            <input
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://erp.company.com/webhooks/cctv-events"
              className="flex-1 rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
            <button
              onClick={() => createWebhookMutation.mutate()}
              disabled={!webhookUrl.trim()}
              className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-medium text-white disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {webhooks.map((w) => (
              <div key={w.id} className="py-2.5 text-xs">
                <p className="font-mono">{w.url}</p>
                <p className="text-[var(--muted)]">{w.events.join(', ')}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
