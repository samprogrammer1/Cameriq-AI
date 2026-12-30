'use client';

import Link from 'next/link';
import { Lock, ArrowLeft } from 'lucide-react';

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-theme-sm">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent)]/15 text-[var(--accent)]">
          <Lock className="h-5 w-5" />
        </div>

        <h1 className="text-2xl font-bold tracking-tight">Organization Provisioning Only</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Self-serve organization creation is disabled. New client organizations are provisioned directly by the{' '}
          <strong>SBC × NOVYX Super Admin</strong> based on your selected package, camera limit, and licensed AI models.
        </p>

        <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-xs text-[var(--muted)]">
          Once your organization is provisioned, your Organization Owner can log in and create separate user accounts
          and custom roles for all your sites from <strong>Users &amp; Permissions</strong>.
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href="/#packages"
            className="flex w-full items-center justify-center rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
          >
            View Packages &amp; Pricing
          </Link>
          <Link
            href="/login"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-medium hover:bg-[var(--border)]/30"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Client Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
