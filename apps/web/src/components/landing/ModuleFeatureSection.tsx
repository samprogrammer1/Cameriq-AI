'use client';

import { AlertOctagon, ArrowRight, Check, Flame, FlameKindling, HardHat, Wind } from 'lucide-react';
import { MotionReveal } from '@/components/landing/MotionReveal';

const MODULES = [
  {
    id: 'module-fire',
    title: 'Fire Detection',
    badge: 'Module 01',
    icon: Flame,
    accent: '#E34C4C',
    camId: 'CAM-01 · FURNACE BAY',
    overlayLabel: 'FIRE EVENT · CONFIRMED',
    image: '/images/modules/fire-bay.png',
    desc: 'Monitor supported camera feeds for visible fire events with temporal persistence and snapshot capture.',
    features: [
      'Configurable monitoring zones',
      'Event persistence settings',
      'Detection confidence display',
      'Incident history',
      'Evidence snapshots where available',
      'Notifications & alert rules',
      'Site and camera-level settings',
    ],
  },
  {
    id: 'module-smoke',
    title: 'Smoke Detection',
    badge: 'Module 02',
    icon: Wind,
    accent: '#2463EB',
    camId: 'CAM-02 · UPPER PLANT',
    overlayLabel: 'SMOKE PLUME · MONITORING',
    image: '/images/modules/smoke-bay.png',
    desc: 'Identify visible smoke conditions in supported camera views across warehouses, electrical rooms, and plant floors.',
    features: [
      'Configurable detection zones',
      'Persistence settings',
      'Event history',
      'Evidence capture where supported',
      'False-positive review feedback',
      'Related incident grouping with fire events',
    ],
  },
  {
    id: 'module-yellow',
    title: 'Yellow Line / Zone Obstruction',
    badge: 'Module 03',
    icon: AlertOctagon,
    accent: '#EAA328',
    camId: 'CAM-03 · LOGISTICS AISLE',
    overlayLabel: 'PATHWAY ZONE · OBSTRUCTION',
    image: '/images/modules/yellow-bay.png',
    desc: 'Monitor designated safety pathways and restricted areas. Pathway object obstruction detection and painted yellow floor-line visibility checks operate as separate detection capabilities.',
    features: [
      'Polygon zone configuration',
      'Restricted-area monitoring',
      'Occupancy duration tracking',
      'Persistent obstruction alerts',
      'Exclusion zones',
      'Separate painted yellow-line visibility vs. object occupancy checks',
    ],
  },
  {
    id: 'module-helmet',
    title: 'Helmet Detection',
    badge: 'Module 04',
    icon: HardHat,
    accent: '#EAA328',
    camId: 'CAM-04 · ASSEMBLY FLOOR',
    overlayLabel: 'PPE CHECK · HELMET MISSING',
    image: '/images/modules/helmet-bay.png',
    hasNativeOverlay: true,
    desc: 'Monitor configured areas for safety helmet compliance using person detection and helmet association.',
    features: [
      'Person detection',
      'Helmet association',
      'Configurable monitored zones',
      'No-helmet event generation',
      'Event snapshots',
      'Compliance analytics',
    ],
  },
  {
    id: 'module-extinguisher',
    title: 'Fire Extinguisher Visibility',
    badge: 'Module 05',
    icon: FlameKindling,
    accent: '#39C7F4',
    camId: 'CAM-05 · CORRIDOR STATION',
    overlayLabel: 'EXTINGUISHER · ACCESS MONITORED',
    image: '/images/modules/extinguisher-bay.png',
    desc: 'Monitor registered fire extinguisher locations for visibility, obstruction, and front access clearance. Camera failure and object visibility loss are tracked as distinct conditions.',
    features: [
      'Reference object registration',
      'Visibility status monitoring',
      'Possible obstruction & possible removal alerts',
      'Configurable persistence timers',
      'Access-area polygon monitoring',
      'Visibility recovery events',
    ],
  },
];

export function ModuleFeatureSection() {
  return (
    <section
      id="ai-modules"
      className="relative overflow-hidden bg-[#F5F8FC] py-20 dark:bg-[#07152F]"
    >
      <div
        className="pointer-events-none absolute inset-0 enterprise-grid-light dark:enterprise-grid-dark opacity-70"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-96 w-[760px] -translate-x-1/2 rounded-full bg-[#2463EB]/10 blur-3xl dark:bg-[#39C7F4]/10"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <MotionReveal className="mx-auto mb-14 max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-[#2463EB]/20 bg-[#2463EB]/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#2463EB] dark:border-[#39C7F4]/25 dark:bg-[#39C7F4]/10 dark:text-[#39C7F4]">
            Five Independent AI Modules
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1E42] dark:text-white sm:text-4xl">
            Purpose-Built Industrial Safety Detection
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Each module is independently entitled, configured per camera, and governed by your
            organization&apos;s security policies. Detection performance depends on camera placement,
            lighting, and stream quality.
          </p>
        </MotionReveal>

        <div className="space-y-8">
          {MODULES.map((m, idx) => {
            const Icon = m.icon;
            const reversed = idx % 2 === 1;
            return (
              <MotionReveal key={m.id} delay={idx * 60}>
                <div
                  id={m.id}
                  className="group enterprise-card grid grid-cols-1 items-center gap-8 rounded-2xl border border-slate-200/90 bg-white/95 p-6 shadow-sm hover:border-[#2463EB]/45 hover:shadow-xl dark:border-white/10 dark:bg-[#0B1E42]/95 dark:hover:border-[#39C7F4]/40 lg:grid-cols-12 lg:p-8"
                >
                  <div className={`space-y-4 lg:col-span-7 ${reversed ? 'lg:order-2' : ''}`}>
                    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200/80 bg-[#F5F8FC] px-3 py-1.5 text-xs font-semibold text-[#0B1E42] dark:border-white/10 dark:bg-[#07152F] dark:text-slate-100">
                      <Icon
                        className="h-4 w-4 transition-transform duration-300 group-hover:scale-110"
                        style={{ color: m.accent }}
                      />
                      <span>{m.badge}</span>
                    </div>
                    <h3 className="text-2xl font-bold text-[#0B1E42] dark:text-white">{m.title}</h3>
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {m.desc}
                    </p>
                    <ul className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                      {m.features.map((f) => (
                        <li
                          key={f}
                          className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                        >
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A36A]" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-2">
                      <a
                        href="#demo-request"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2463EB] transition-colors hover:text-[#1D4ED8] dark:text-[#39C7F4] dark:hover:text-cyan-300"
                      >
                        Learn More &amp; Request Assessment
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </a>
                    </div>
                  </div>

                  {/* Industrial CCTV Sample Overlay Visual */}
                  <div
                    className={`relative overflow-hidden rounded-xl border border-slate-200/80 bg-[#051126] p-4 text-white shadow-inner dark:border-white/15 lg:col-span-5 ${
                      reversed ? 'lg:order-1' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-1.5 w-1.5 rounded-full animate-pulse"
                          style={{ backgroundColor: m.accent }}
                        />
                        {m.camId}
                      </span>
                      <span className="font-semibold" style={{ color: m.accent }}>
                        DEMO OVERLAY
                      </span>
                    </div>
                    <div className="relative mt-3 aspect-[16/10] overflow-hidden rounded-lg border border-white/10 bg-[#0B1E42]">
                      <img
                        src={m.image}
                        alt={`${m.title} industrial CCTV view`}
                        loading="lazy"
                        className="h-full w-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#051126]/65 via-transparent to-transparent" />
                      {!('hasNativeOverlay' in m && m.hasNativeOverlay) && (
                        <div
                          className="pointer-events-none absolute inset-x-7 inset-y-5 rounded border-2 transition-all duration-300 group-hover:inset-x-6 group-hover:inset-y-4"
                          style={{ borderColor: m.accent, backgroundColor: `${m.accent}14` }}
                        >
                          <span
                            className="inline-block px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow"
                            style={{ backgroundColor: m.accent }}
                          >
                            {m.overlayLabel}
                          </span>
                        </div>
                      )}
                    </div>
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
