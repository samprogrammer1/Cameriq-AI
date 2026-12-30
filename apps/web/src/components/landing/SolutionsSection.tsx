'use client';

import { ArrowDown, ArrowRight } from 'lucide-react';
import { MotionReveal } from '@/components/landing/MotionReveal';

const STEPS = [
  {
    num: '01',
    title: 'Connect',
    desc: 'Connect compatible existing CCTV cameras, IP streams and NVR systems.',
  },
  {
    num: '02',
    title: 'Monitor',
    desc: 'AI models analyze supported camera streams for configured safety conditions.',
  },
  {
    num: '03',
    title: 'Respond',
    desc: 'Generate events, notify authorized users and maintain incident history.',
  },
];

const ARCH_LAYERS = [
  { name: 'Existing CCTV / NVR', detail: 'RTSP / ONVIF / Channel Streams' },
  { name: 'Camera Integration Layer', detail: 'MediaMTX & Health Diagnostics' },
  { name: 'AI Detection Engine', detail: '5 Independent Safety Models' },
  { name: 'Events and Alerts', detail: 'Correlation, Cooldown & Webhooks' },
  { name: 'Customer Dashboard', detail: 'Multi-Site Branded Workspace' },
];

export function SolutionsSection() {
  return (
    <section
      id="solutions"
      className="relative overflow-hidden bg-white py-20 dark:bg-[#0B1E42]"
    >
      <div
        className="pointer-events-none absolute -right-32 top-10 h-80 w-80 rounded-full bg-[#2463EB]/10 blur-3xl dark:bg-[#39C7F4]/10"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <MotionReveal className="mx-auto mb-12 max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-[#2463EB]/20 bg-[#2463EB]/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#2463EB] dark:border-[#39C7F4]/25 dark:bg-[#39C7F4]/10 dark:text-[#39C7F4]">
            Platform Architecture
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1E42] dark:text-white sm:text-4xl">
            One Platform. Multiple Layers of Safety.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Designed to layer AI monitoring over existing CCTV infrastructure. Camera compatibility
            depends on the device and stream configuration.
          </p>
        </MotionReveal>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            {STEPS.map((s, idx) => (
              <MotionReveal key={s.num} delay={idx * 70}>
                <div className="enterprise-card flex gap-4 rounded-xl border border-slate-200/90 bg-[#F5F8FC] p-5 hover:border-[#2463EB]/45 hover:shadow-md dark:border-white/10 dark:bg-[#07152F] dark:hover:border-[#39C7F4]/40">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#2463EB] font-mono text-xs font-bold text-white shadow-sm">
                    {s.num}
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-[#0B1E42] dark:text-white">{s.title}</h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{s.desc}</p>
                  </div>
                </div>
              </MotionReveal>
            ))}
            <MotionReveal delay={220} className="pt-2">
              <a
                href="#demo-request"
                className="inline-flex items-center gap-2 rounded-xl bg-[#2463EB] px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#1D4ED8]"
              >
                Request a Demo
                <ArrowRight className="h-4 w-4" />
              </a>
            </MotionReveal>
          </div>

          <MotionReveal delay={140} className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-[#051126] p-6 text-white shadow-xl dark:border-white/15">
              <p className="mb-4 text-center text-[11px] font-semibold uppercase tracking-wider text-[#39C7F4]">
                Data &amp; Video Pipeline
              </p>
              <div className="flex flex-col items-center">
                {ARCH_LAYERS.map((layer, idx) => (
                  <div key={layer.name} className="flex w-full flex-col items-center">
                    <div className="w-full rounded-xl border border-white/15 bg-[#0B1E42]/90 px-4 py-3 text-center transition-colors hover:border-[#39C7F4]/50">
                      <p className="text-xs font-semibold text-white">{layer.name}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">{layer.detail}</p>
                    </div>
                    {idx < ARCH_LAYERS.length - 1 && (
                      <ArrowDown className="my-1.5 h-4 w-4 text-[#39C7F4]" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </MotionReveal>
        </div>
      </div>
    </section>
  );
}
