'use client';

import { CheckCircle2, Lock, Shield } from 'lucide-react';
import { BrandLockup } from '@/components/landing/BrandLockup';
import { MotionReveal } from '@/components/landing/MotionReveal';
import { BRANDING } from '@/config/branding';

const CONTROLS = [
  'Organization-specific workspaces',
  'Role-based permissions (Owner, Admin, Safety Manager, Supervisor, Operator, Viewer, Auditor)',
  'Secure encrypted camera credential storage',
  'Immutable event & configuration audit history',
  'Configurable evidence retention policies',
  'Site-level & camera-level access controls',
  'Centralized provider administration',
];

export function TrustSecuritySection() {
  return (
    <section id="security" className="relative bg-[#F5F8FC] py-20 dark:bg-[#07152F]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <MotionReveal className="lg:col-span-7">
            <div className="enterprise-card h-full rounded-2xl border border-slate-200/90 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-[#0B1E42]">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2463EB] dark:text-[#39C7F4]">
                <Lock className="h-4 w-4" />
                Trust &amp; Security
              </div>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0B1E42] dark:text-white">
                Designed for Controlled, Accountable Monitoring
              </h2>
              <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {CONTROLS.map((c) => (
                  <li
                    key={c}
                    className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A36A]" />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </div>
          </MotionReveal>

          <MotionReveal delay={100} className="lg:col-span-5">
            <div
              id="about"
              className="enterprise-card flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-[#051126] p-8 text-white shadow-xl dark:border-white/15"
            >
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#39C7F4]">
                  <Shield className="h-4 w-4" />
                  About the Partnership
                </div>
                <h3 className="mt-2 text-2xl font-bold">{BRANDING.partnershipLine}</h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  SBC and NOVYX Solutions jointly deliver this AI-Powered CCTV Monitoring Platform,
                  combining industrial operational delivery with real-time computer vision and
                  multi-tenant security architecture.
                </p>
              </div>
              <div className="mt-6 border-t border-white/15 pt-5">
                <BrandLockup tone="dark" />
              </div>
            </div>
          </MotionReveal>
        </div>
      </div>
    </section>
  );
}
