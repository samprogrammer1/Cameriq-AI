'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, CheckCircle2, Cpu, FileText, Server, Shield, Ticket, Video } from 'lucide-react';
import { PartnerLogosStrip } from '@/components/branding/PartnerBranding';
import { BRANDING } from '@/config/branding';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

async function adminFetch<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function SuperAdminPanels({
  tab,
  token,
  orgs,
}: {
  tab: string;
  token: string;
  orgs: Array<{ id: string; name: string; slug: string; subscriptions?: Array<{ planCode: string; status: string; maxCameras: number; currentPeriodEnd?: string | null }> }>;
}) {
  const queryClient = useQueryClient();
  const [invOrgId, setInvOrgId] = useState(orgs[0]?.id ?? '');
  const [invAmount, setInvAmount] = useState(9999);
  const [invNotes, setInvNotes] = useState('');

  const { data: overview } = useQuery({
    queryKey: ['sa-overview'],
    enabled: Boolean(token && (tab === 'infrastructure' || tab === 'revenue' || tab === 'notifications')),
    queryFn: () => adminFetch<any>('/super-admin/overview', token),
  });

  const { data: cameras = [] } = useQuery({
    queryKey: ['sa-camera-health'],
    enabled: Boolean(token && tab === 'camera-health'),
    queryFn: () => adminFetch<any[]>('/super-admin/camera-health', token),
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['sa-audit-logs'],
    enabled: Boolean(token && tab === 'audit-logs'),
    queryFn: () => adminFetch<any[]>('/super-admin/audit-logs', token),
  });

  const { data: aiModels = [] } = useQuery({
    queryKey: ['sa-ai-registry'],
    enabled: Boolean(token && tab === 'ai-registry'),
    queryFn: () => adminFetch<any[]>('/super-admin/ai-registry', token),
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['sa-invoices'],
    enabled: Boolean(token && (tab === 'invoices' || tab === 'revenue')),
    queryFn: () => adminFetch<any[]>('/super-admin/invoices', token),
  });

  const { data: tickets = [] } = useQuery({
    queryKey: ['sa-tickets'],
    enabled: Boolean(token && tab === 'support'),
    queryFn: () => adminFetch<any[]>('/super-admin/tickets', token),
  });

  const createInvoiceMutation = useMutation({
    mutationFn: () =>
      adminFetch('/super-admin/invoices', token, {
        method: 'POST',
        body: JSON.stringify({
          organizationId: invOrgId || orgs[0]?.id,
          amount: Number(invAmount),
          currency: 'INR',
          status: 'PENDING',
          notes: invNotes || undefined,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sa-invoices'] });
      setInvNotes('');
    },
  });

  const updateTicketMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminFetch(`/super-admin/tickets/${id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sa-tickets'] }),
  });

  if (tab === 'subscriptions') {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
        <h2 className="text-lg font-bold">Subscriptions &amp; Renewals</h2>
        <p className="mb-4 text-xs text-[var(--muted)]">
          Active client packages, camera capacity limits, and renewal periods
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] text-xs uppercase text-[var(--muted)]">
              <tr>
                <th className="py-2.5">Organization</th>
                <th className="py-2.5">Package</th>
                <th className="py-2.5">Status</th>
                <th className="py-2.5">Camera Limit</th>
                <th className="py-2.5">Period End</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {orgs.map((o) => {
                const sub = o.subscriptions?.[0];
                return (
                  <tr key={o.id}>
                    <td className="py-3 font-medium">{o.name}</td>
                    <td className="py-3 uppercase">{sub?.planCode ?? 'N/A'}</td>
                    <td className="py-3">
                      <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-500">
                        {sub?.status ?? 'active'}
                      </span>
                    </td>
                    <td className="py-3">{sub?.maxCameras ?? '-'}</td>
                    <td className="py-3 text-xs text-[var(--muted)]">
                      {sub?.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toLocaleDateString() : 'Auto-renew'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (tab === 'invoices') {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
          <h2 className="mb-3 text-base font-bold">Create Invoice</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <select
              value={invOrgId || orgs[0]?.id || ''}
              onChange={(e) => setInvOrgId(e.target.value)}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            >
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={invAmount}
              onChange={(e) => setInvAmount(Number(e.target.value))}
              placeholder="Amount (INR)"
              className="rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
            <input
              value={invNotes}
              onChange={(e) => setInvNotes(e.target.value)}
              placeholder="Billing period / notes"
              className="rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => createInvoiceMutation.mutate()}
              disabled={orgs.length === 0 || createInvoiceMutation.isPending}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
            >
              Generate Invoice
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
          <h2 className="mb-3 text-base font-bold">Invoices &amp; Payments</h2>
          {invoices.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No invoices generated yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] text-xs uppercase text-[var(--muted)]">
                  <tr>
                    <th className="py-2">Invoice #</th>
                    <th className="py-2">Organization</th>
                    <th className="py-2">Amount</th>
                    <th className="py-2">Status</th>
                    <th className="py-2">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {invoices.map((inv: any) => (
                    <tr key={inv.id ?? inv.invoice_number}>
                      <td className="py-2.5 font-mono text-xs">{inv.invoiceNumber ?? inv.invoice_number}</td>
                      <td className="py-2.5">{inv.organization?.name ?? inv.org_name ?? '-'}</td>
                      <td className="py-2.5 font-medium">
                        {inv.currency ?? 'INR'} {Number(inv.amount ?? 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 text-xs">{inv.status}</td>
                      <td className="py-2.5 text-xs text-[var(--muted)]">
                        {new Date(inv.createdAt ?? inv.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (tab === 'revenue') {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
          <p className="text-xs text-[var(--muted)]">Monthly Recurring Revenue (MRR)</p>
          <p className="mt-2 text-2xl font-bold">
            {overview?.subscriptions?.currency ?? 'INR'}{' '}
            {Number(overview?.subscriptions?.mrr ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
          <p className="text-xs text-[var(--muted)]">Active Subscriptions</p>
          <p className="mt-2 text-2xl font-bold">{overview?.subscriptions?.active ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
          <p className="text-xs text-[var(--muted)]">Total Invoices Issued</p>
          <p className="mt-2 text-2xl font-bold">{invoices.length}</p>
        </div>
      </div>
    );
  }

  if (tab === 'ai-registry') {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
        <div className="mb-4 flex items-center gap-2">
          <Cpu className="h-5 w-5 text-[var(--accent)]" />
          <h2 className="text-lg font-bold">AI Model Registry</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {aiModels.map((m: any) => (
            <div key={m.id} className="rounded-xl border border-[var(--border)] p-4">
              <div className="flex items-center justify-between">
                <p className="font-semibold">{m.name}</p>
                <span className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 font-mono text-[10px] text-[var(--accent)]">
                  {m.slug}
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">{m.description}</p>
              <p className="mt-2 text-xs text-[var(--muted)]">
                Assigned Cameras: {m._count?.aiConfigs ?? 0} · Total Events: {m._count?.events ?? 0}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'camera-health') {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
        <div className="mb-4 flex items-center gap-2">
          <Video className="h-5 w-5 text-[var(--accent)]" />
          <h2 className="text-lg font-bold">Camera &amp; Stream Health ({cameras.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] text-xs uppercase text-[var(--muted)]">
              <tr>
                <th className="py-2">Camera</th>
                <th className="py-2">Organization</th>
                <th className="py-2">Site</th>
                <th className="py-2">Type</th>
                <th className="py-2">Stream</th>
                <th className="py-2">AI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {cameras.map((c: any) => (
                <tr key={c.id}>
                  <td className="py-2.5 font-medium">{c.name}</td>
                  <td className="py-2.5 text-xs">{c.organization?.name}</td>
                  <td className="py-2.5 text-xs text-[var(--muted)]">{c.site?.name}</td>
                  <td className="py-2.5 text-xs">{c.cameraType}</td>
                  <td className="py-2.5 text-xs">{c.streamStatus}</td>
                  <td className="py-2.5 text-xs">{c.aiStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (tab === 'infrastructure') {
    const infra = overview?.infrastructure ?? {};
    const services = [
      ['PostgreSQL Database', infra.database ?? 'unknown'],
      ['MediaMTX Streaming Server', infra.mediamtx ?? 'unknown'],
      ['Python AI Vision Engine', infra.aiEngine ?? 'unknown'],
      ['Qdrant Vector Store', infra.qdrant ?? 'unknown'],
    ];
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {services.map(([name, status]) => (
          <div key={name} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-theme-sm">
            <div className="flex items-center justify-between">
              <Server className="h-4 w-4 text-[var(--accent)]" />
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  status === 'healthy'
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : 'bg-red-500/15 text-red-400'
                }`}
              >
                {status}
              </span>
            </div>
            <p className="mt-3 text-sm font-semibold">{name}</p>
          </div>
        ))}
      </div>
    );
  }

  if (tab === 'support') {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
        <div className="mb-4 flex items-center gap-2">
          <Ticket className="h-5 w-5 text-[var(--accent)]" />
          <h2 className="text-lg font-bold">Support Center</h2>
        </div>
        {tickets.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No support tickets submitted by client organizations yet.</p>
        ) : (
          <div className="space-y-3">
            {tickets.map((t: any) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-4">
                <div>
                  <p className="font-semibold">{t.subject}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {t.organization?.name ?? t.org_name} · Priority: {t.priority}
                  </p>
                </div>
                <select
                  value={t.status}
                  onChange={(e) => updateTicketMutation.mutate({ id: t.id, status: e.target.value })}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (tab === 'audit-logs') {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
        <div className="mb-4 flex items-center gap-2">
          <FileText className="h-5 w-5 text-[var(--accent)]" />
          <h2 className="text-lg font-bold">Platform Audit Logs</h2>
        </div>
        <div className="space-y-2">
          {auditLogs.map((log: any) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] px-4 py-2.5 text-xs">
              <div>
                <span className="font-mono font-semibold">{log.action}</span>
                <span className="ml-2 text-[var(--muted)]">
                  {log.organization?.name ?? log.organizationId} · {log.resourceType}
                </span>
              </div>
              <span className="text-[var(--muted)]">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'branding') {
    return (
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
        <h2 className="text-lg font-bold">Partnership Branding &amp; White Label</h2>
        <p className="text-xs text-[var(--muted)]">
          Centralized product and partner identity applied across login, customer console, and exported reports
        </p>
        <div className="rounded-xl border border-[var(--border)] p-5">
          <p className="text-sm font-bold">{BRANDING.productName}</p>
          <p className="text-xs text-[var(--muted)]">{BRANDING.productSubtitle}</p>
          <div className="mt-4 flex justify-start">
            <PartnerLogosStrip />
          </div>
          <p className="mt-4 text-xs text-[var(--muted)]">Footer: {BRANDING.footerText}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-[var(--accent)]" />
        <h2 className="text-lg font-bold capitalize">{tab.replace('-', ' ')}</h2>
      </div>
      <p className="mt-2 flex items-center gap-2 text-sm text-[var(--muted)]">
        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
        Platform security &amp; operational policies are active (`SUPER_ADMIN` isolated from tenant RBAC).
      </p>
    </div>
  );
}
