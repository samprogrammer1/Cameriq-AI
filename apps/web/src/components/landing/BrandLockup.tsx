'use client';

import { useState } from 'react';
import { BRANDING } from '@/config/branding';

export function BrandLockup({
  compact = false,
  tone = 'light',
}: {
  compact?: boolean;
  tone?: 'auto' | 'light' | 'dark';
}) {
  const [sbcErr, setSbcErr] = useState(false);
  const [novyxErr, setNovyxErr] = useState(false);

  const imgHeight = compact ? 'h-5 max-w-[72px]' : 'h-6 max-w-[92px]';
  const dividerColor =
    tone === 'dark'
      ? 'bg-white/25'
      : tone === 'light'
        ? 'bg-slate-300'
        : 'bg-slate-300 dark:bg-white/25';

  return (
    <div className="inline-flex items-center gap-2.5">
      {!sbcErr ? (
        <img
          src={BRANDING.partners.business.logoPath}
          alt="SBC"
          onError={() => setSbcErr(true)}
          className={`${imgHeight} w-auto object-contain ${
            tone === 'dark' ? 'rounded bg-white/95 px-1.5 py-0.5' : ''
          }`}
        />
      ) : (
        <span className="text-xs font-bold tracking-tight text-slate-900">SBC</span>
      )}

      <span aria-hidden="true" className={`h-5 w-px ${dividerColor}`} />

      {!novyxErr ? (
        <img
          src={BRANDING.partners.technology.logoPath}
          alt="NOVYX Solutions"
          onError={() => setNovyxErr(true)}
          className={`${imgHeight} w-auto object-contain ${
            tone === 'dark' ? 'rounded bg-white/95 px-1.5 py-0.5' : ''
          }`}
        />
      ) : (
        <span className="text-xs font-bold tracking-tight text-slate-900">NOVYX</span>
      )}
    </div>
  );
}
