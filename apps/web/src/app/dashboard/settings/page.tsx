'use client';

import { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';
import { useAuthStore } from '@/stores/auth-store';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const orgId = user?.organizationId ?? '';
  const edgeCmd = [
    `$env:API_BASE_URL="${API_BASE}"`,
    `$env:SUPER_ADMIN_SECRET="cameriq_super_admin_dev_key"`,
    `$env:ORGANIZATION_ID="${orgId}"`,
    `services\\ai-engine\\.venv\\Scripts\\uvicorn.exe app.main:app --app-dir services\\ai-engine --host 0.0.0.0 --port 8000`,
  ].join('\n');

  const curlCmd = `curl.exe -H "x-super-admin-key: cameriq_super_admin_dev_key" "${API_BASE}/ai-models/active-streams?organizationId=${orgId}"`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings &amp; Privacy</h1>
        <p className="text-sm text-[var(--muted)]">
          Tenant configuration, Factory PC connection commands, and privacy defaults
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-xs text-[var(--muted)]">Organization</p>
            <p className="font-medium">{user?.organizationName}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">Organization ID</p>
            <div className="mt-0.5 flex items-center gap-2">
              <code className="rounded bg-[var(--bg)] px-2 py-1 font-mono text-xs">{orgId || '-'}</code>
              {orgId && (
                <button
                  type="button"
                  onClick={() => copyText('orgId', orgId)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs hover:bg-[var(--border)]/40"
                >
                  {copiedKey === 'orgId' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'orgId' ? 'Copied' : 'Copy ID'}
                </button>
              )}
            </div>
          </div>
        </div>

        {orgId && (
          <div className="space-y-3 border-t border-[var(--border)] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[var(--accent)]" />
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                  Factory Windows PC AI Engine Command (PowerShell)
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText('edgeCmd', edgeCmd)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
              >
                {copiedKey === 'edgeCmd' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === 'edgeCmd' ? 'Copied CMD!' : 'Copy Start CMD'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs leading-relaxed">
              {edgeCmd}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-xs font-medium text-[var(--muted)]">Active Streams Test (Curl)</p>
              <button
                type="button"
                onClick={() => copyText('curlCmd', curlCmd)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-1 text-xs font-medium hover:bg-[var(--border)]/40"
              >
                {copiedKey === 'curlCmd' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === 'curlCmd' ? 'Copied Curl!' : 'Copy Curl'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs">
              {curlCmd}
            </pre>
          </div>
        )}

        <div className="border-t border-[var(--border)] pt-4">
          <p className="text-xs text-[var(--muted)]">Privacy Defaults</p>
          <ul className="mt-1 list-disc pl-5 text-xs text-[var(--muted)]">
            <li>Audio recording is disabled by default across all cameras.</li>
            <li>No biometric facial recognition databases are enabled.</li>
            <li>Original video evidence is preserved separately from AI-enhanced previews.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
