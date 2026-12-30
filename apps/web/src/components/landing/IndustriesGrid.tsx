'use client';

import { ArrowRight, Building2, Factory, HardHat, Layers, Truck, Warehouse } from 'lucide-react';
import { MotionReveal } from '@/components/landing/MotionReveal';

const INDUSTRIES = [
  {
    name: 'Manufacturing',
    desc: 'Monitor assembly lines, welding bays, and walkways for fire, smoke, helmet compliance, and aisle clearance.',
    icon: Factory,
    image: '/images/modules/helmet-bay.png',
  },
  {
    name: 'Warehousing & Logistics',
    desc: 'Keep emergency exits, loading docks, and yellow-marked forklift corridors unobstructed.',
    icon: Warehouse,
    image: '/images/modules/yellow-bay.png',
  },
  {
    name: 'Construction',
    desc: 'Verify safety helmet usage in active work zones and monitor temporary perimeter boundaries.',
    icon: HardHat,
    image: '/images/modules/helmet-bay.png',
  },
  {
    name: 'Industrial Plants',
    desc: 'Continuous fire, smoke, and fire-extinguisher readiness monitoring across high-risk process areas.',
    icon: Layers,
    image: '/images/modules/fire-bay.png',
  },
  {
    name: 'Commercial Facilities',
    desc: 'Centralized corridor clearance, utility-room smoke monitoring, and safety asset visibility.',
    icon: Building2,
    image: '/images/modules/extinguisher-bay.png',
  },
  {
    name: 'Large Operational Sites',
    desc: 'Multi-site governance with site-level roles, camera health checks, and unified incident escalation.',
    icon: Truck,
    image: '/images/modules/smoke-bay.png',
  },
];

export function IndustriesGrid() {
  return (
    <section id="industries" className="relative bg-white py-20 dark:bg-[#0B1E42]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <MotionReveal className="mx-auto mb-12 max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-[#2463EB]/20 bg-[#2463EB]/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#2463EB] dark:border-[#39C7F4]/25 dark:bg-[#39C7F4]/10 dark:text-[#39C7F4]">
            Sector Applications
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1E42] dark:text-white sm:text-4xl">
            Designed for Demanding Industrial Environments
          </h2>
        </MotionReveal>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {INDUSTRIES.map((ind, idx) => {
            const Icon = ind.icon;
            return (
              <MotionReveal key={ind.name} delay={idx * 55} className="h-full">
                <div className="group enterprise-card flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-[#F5F8FC] hover:border-[#2463EB]/45 hover:shadow-lg dark:border-white/10 dark:bg-[#07152F] dark:hover:border-[#39C7F4]/40">
                  <div className="relative h-36 w-full overflow-hidden bg-[#051126]">
                    <img
                      src={ind.image}
                      alt={`${ind.name} industrial environment`}
                      loading="lazy"
                      className="h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#051126]/65 via-transparent to-transparent" />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2463EB]/10 text-[#2463EB] dark:bg-[#39C7F4]/15 dark:text-[#39C7F4]">
                        <Icon className="h-5 w-5 transition-transform duration-300 group-hover:scale-110" />
                      </div>
                      <h3 className="mt-4 text-lg font-bold text-[#0B1E42] dark:text-white">
                        {ind.name}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {ind.desc}
                      </p>
                    </div>
                    <a
                      href="#demo-request"
                      className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2463EB] hover:underline dark:text-[#39C7F4]"
                    >
                      Learn More
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </a>
                  </div>
                </div>
              </MotionReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
