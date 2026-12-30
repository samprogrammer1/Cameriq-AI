'use client';

import { useState } from 'react';
import { BRANDING, type PartnerConfig } from '@/config/branding';

export function PartnerLogo({
  partner,
  compact = false,
}: {
  partner: PartnerConfig;
  compact?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="inline-flex items-center gap-2.5">
      {!imgFailed ? (
        <div className="flex items-center justify-center rounded-md bg-white/95 px-2 py-1 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700/60">
          <img
            src={partner.logoPath}
            alt={`${partner.name} official logo`}
            onError={() => setImgFailed(true)}
            className={compact ? 'h-5 w-auto max-w-[90px] object-contain' : 'h-7 w-auto max-w-[120px] object-contain'}
          />
        </div>
      ) : (
        <span className="text-xs font-bold tracking-tight text-slate-800 dark:text-slate-100">
          {partner.name}
        </span>
      )}
      {!compact && (
        <div className="text-left leading-tight">
          <p className="text-xs font-semibold tracking-tight text-slate-800 dark:text-slate-100">
            {partner.name}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">{partner.role}</p>
        </div>
      )}
    </div>
  );
}

export function PartnerLogosStrip({
  compact = false,
  showRoles = false,
}: {
  compact?: boolean;
  showRoles?: boolean;
}) {
  return (
    <div className="inline-flex flex-wrap items-center justify-center gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-2.5 dark:border-slate-700/80 dark:bg-slate-900/50">
      <PartnerLogo partner={BRANDING.partners.business} compact={compact && !showRoles} />
      <div
        aria-hidden="true"
        className="h-7 w-px bg-slate-300/90 dark:bg-slate-600/90"
      />
      <PartnerLogo partner={BRANDING.partners.technology} compact={compact && !showRoles} />
    </div>
  );
}

export function AppFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)] px-6 py-3 text-xs text-[var(--muted)]">
      <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center justify-between gap-3">
        <span>{BRANDING.productSubtitle}</span>
        <span className="font-medium">Powered by SBC × NOVYX Solutions</span>
      </div>
    </footer>
  );
}
