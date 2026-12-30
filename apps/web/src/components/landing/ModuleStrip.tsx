'use client';

import { AlertTriangle, Cloud, Flame, FlameKindling, HardHat } from 'lucide-react';

const STRIP_MODULES = [
  {
    id: 'module-fire',
    title: 'Fire Detection',
    desc: 'Detect fire in real-time',
    icon: Flame,
    badgeCls: 'bg-[#E34C4C]/15 text-[#F87171] border-[#E34C4C]/30',
  },
  {
    id: 'module-smoke',
    title: 'Smoke Detection',
    desc: 'Get early warnings',
    icon: Cloud,
    badgeCls: 'bg-slate-400/15 text-slate-200 border-slate-400/30',
  },
  {
    id: 'module-yellow',
    title: 'Yellow Line Monitoring',
    desc: 'Prevent pathway blockage',
    icon: AlertTriangle,
    badgeCls: 'bg-[#EAA328]/15 text-[#FBBF24] border-[#EAA328]/30',
  },
  {
    id: 'module-helmet',
    title: 'Helmet Detection',
    desc: 'Ensure PPE compliance',
    icon: HardHat,
    badgeCls: 'bg-[#39C7F4]/15 text-[#38BDF8] border-[#39C7F4]/30',
  },
  {
    id: 'module-extinguisher',
    title: 'Extinguisher Monitoring',
    desc: 'Track visibility & access',
    icon: FlameKindling,
    badgeCls: 'bg-[#16A36A]/15 text-[#34D399] border-[#16A36A]/30',
  },
];

export function ModuleStrip() {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/15 bg-white/[0.07] backdrop-blur-md">
      <div className="grid grid-cols-1 divide-y divide-white/10 sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
        {STRIP_MODULES.map((m) => {
          const Icon = m.icon;
          return (
            <a
              key={m.id}
              href={`#${m.id}`}
              className="group flex items-center gap-3.5 px-5 py-4 transition hover:bg-white/[0.06]"
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${m.badgeCls}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-white group-hover:text-[#39C7F4]">
                  {m.title}
                </h2>
                <p className="truncate text-xs text-slate-300">{m.desc}</p>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}
