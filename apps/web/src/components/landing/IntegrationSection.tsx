'use client';

import { ArrowRight, Camera, CheckCircle2, Cpu, LayoutDashboard, Network } from 'lucide-react';
import { MotionReveal } from '@/components/landing/MotionReveal';

const FLOW = [
  { label: 'Existing Camera Infrastructure', icon: Camera },
  { label: 'Integration', icon: Network },
  { label: 'AI Monitoring', icon: Cpu },
  { label: 'Dashboard', icon: LayoutDashboard },
];

const SUPPORTED_SOURCES = [
  'IP cameras (RTSP / HTTP)',
  'ONVIF-compatible devices',
  'NVR / DVR channel streams',
  'Local video infrastructure',
];

export function IntegrationSection() {
  return (
    <section id="integration" className="relative bg-[#F5F8FC] py-20 dark:bg-[#07152F]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <MotionReveal className="mx-auto mb-12 max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-[#2463EB]/20 bg-[#2463EB]/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#2463EB] dark:border-[#39C7F4]/25 dark:bg-[#39C7F4]/10 dark:text-[#39C7F4]">
            Infrastructure Compatibility
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1E42] dark:text-white sm:text-4xl">
            Works With Your Existing CCTV Infrastructure
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Integrate with supported camera streams without replacing existing hardware. A
            compatibility assessment verifies stream codecs, network reachability, and frame rates
            prior to deployment.
          </p>
        </MotionReveal>

        {/* Horizontal Flow */}
        <MotionReveal delay={80} className="mb-10 grid grid-cols-1 gap-3 md:grid-cols-4">
          {FLOW.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div key={step.label} className="relative flex items-center gap-3">
                <div className="enterprise-card flex w-full items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm hover:border-[#2463EB]/45 dark:border-white/10 dark:bg-[#0B1E42] dark:hover:border-[#39C7F4]/40">
                  <Icon className="h-5 w-5 shrink-0 text-[#2463EB] dark:text-[#39C7F4]" />
                  <span className="text-xs font-semibold text-[#0B1E42] dark:text-white">
                    {step.label}
                  </span>
                </div>
                {idx < FLOW.length - 1 && (
                  <ArrowRight className="hidden h-4 w-4 shrink-0 text-[#2463EB] dark:text-[#39C7F4] md:block" />
                )}
              </div>
            );
          })}
        </MotionReveal>

        <MotionReveal delay={140}>
          <div className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0B1E42] md:grid-cols-2 md:p-8">
            <div>
              <h3 className="text-base font-bold text-[#0B1E42] dark:text-white">
                Supported Camera &amp; Stream Inputs
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                {SUPPORTED_SOURCES.map((s) => (
                  <li key={s} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A36A]" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0B1E42] dark:text-white">
                Operational Safeguards
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2463EB] dark:text-[#39C7F4]" />
                  <span>Encrypted RTSP credential storage</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2463EB] dark:text-[#39C7F4]" />
                  <span>Continuous camera health monitoring</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2463EB] dark:text-[#39C7F4]" />
                  <span>Centralized camera &amp; zone management</span>
                </li>
              </ul>
            </div>
          </div>
        </MotionReveal>
      </div>
    </section>
  );
}
