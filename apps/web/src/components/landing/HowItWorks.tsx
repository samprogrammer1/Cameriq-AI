'use client';

import { MotionReveal } from '@/components/landing/MotionReveal';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Request a Demo',
    desc: 'Tell us about your organization and requirements.',
  },
  {
    step: '02',
    title: 'Infrastructure Assessment',
    desc: 'Review existing cameras, NVR compatibility and site requirements.',
  },
  {
    step: '03',
    title: 'Configuration',
    desc: 'Configure approved cameras, monitoring zones, modules and authorized users.',
  },
  {
    step: '04',
    title: 'Go Live',
    desc: 'Start monitoring supported camera feeds and reviewing generated safety events.',
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="relative bg-[#F5F8FC] py-20 dark:bg-[#07152F]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <MotionReveal className="mx-auto mb-12 max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-[#2463EB]/20 bg-[#2463EB]/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#2463EB] dark:border-[#39C7F4]/25 dark:bg-[#39C7F4]/10 dark:text-[#39C7F4]">
            Onboarding Process
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1E42] dark:text-white sm:text-4xl">
            How It Works
          </h2>
        </MotionReveal>

        <div className="relative grid grid-cols-1 gap-6 md:grid-cols-4">
          <div
            className="pointer-events-none absolute left-10 right-10 top-11 hidden h-px bg-gradient-to-r from-[#2463EB]/30 via-[#39C7F4]/40 to-[#2463EB]/30 md:block"
            aria-hidden="true"
          />
          {WORKFLOW_STEPS.map((item, idx) => (
            <MotionReveal key={item.step} delay={idx * 70} className="h-full">
              <div className="enterprise-card relative h-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm hover:border-[#2463EB]/45 hover:shadow-md dark:border-white/10 dark:bg-[#0B1E42] dark:hover:border-[#39C7F4]/40">
                <span className="inline-flex rounded-lg bg-[#2463EB] px-3 py-1 font-mono text-xs font-bold text-white shadow-sm">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-bold text-[#0B1E42] dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.desc}
                </p>
              </div>
            </MotionReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
