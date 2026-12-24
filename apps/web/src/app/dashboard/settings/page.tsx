'use client';

import { useAuthStore } from '@/stores/auth-store';

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings &amp; Privacy</h1>
        <p className="text-sm text-[var(--muted)]">
          Tenant configuration, data retention, and privacy defaults
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm">
        <div>
          <p className="text-xs text-[var(--muted)]">Organization</p>
          <p className="font-medium">{user?.organizationName}</p>
        </div>
        <div>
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
