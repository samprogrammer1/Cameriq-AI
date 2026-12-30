'use client';

import {
  Activity,
  Bell,
  Building2,
  FileBarChart,
  History,
  Layers,
  Lock,
  ShieldCheck,
  Sliders,
  Users,
} from 'lucide-react';
import { MotionReveal } from '@/components/landing/MotionReveal';

const CAPABILITIES = [
  { title: 'Multi-Site Monitoring', desc: 'Organize cameras across plants, warehouses, and buildings.', icon: Building2 },
  { title: 'Centralized Event Management', desc: 'Track, acknowledge, assign, and resolve safety incidents.', icon: Layers },
  { title: 'Camera Health Monitoring', desc: 'Detect offline or obstructed feeds separately from AI alerts.', icon: Activity },
  { title: 'Role-Based Access', desc: 'Granular permissions across owners, managers, operators, and auditors.', icon: Users },
  { title: 'Organization-Level Workspaces', desc: 'Dedicated client-branded console for every provisioned tenant.', icon: ShieldCheck },
  { title: 'Configurable Notifications', desc: 'Rule-based alerts, cooldown policies, and webhook/email routing.', icon: Bell },
  { title: 'Reports and Analytics', desc: 'Exportable operational summaries in CSV and printable PDF formats.', icon: FileBarChart },
  { title: 'Secure Tenant Isolation', desc: 'Strict organization-scoped data and camera access enforcement.', icon: Lock },
  { title: 'Subscription & Module Management', desc: 'Independent module entitlements and camera capacity governance.', icon: Sliders },
  { title: 'Audit History', desc: 'Immutable audit trail for configuration changes and incident actions.', icon: History },
];

export function EnterpriseFeatures() {
  return (
    <section id="capabilities" className="relative bg-white py-20 dark:bg-[#0B1E42]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <MotionReveal className="mx-auto mb-12 max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-[#2463EB]/20 bg-[#2463EB]/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#2463EB] dark:border-[#39C7F4]/25 dark:bg-[#39C7F4]/10 dark:text-[#39C7F4]">
            Enterprise Capabilities
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1E42] dark:text-white sm:text-4xl">
            Built for Multi-Site Governance &amp; Control
          </h2>
        </MotionReveal>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CAPABILITIES.map((c, idx) => {
            const Icon = c.icon;
            return (
              <MotionReveal key={c.title} delay={idx * 35} className="h-full">
                <div className="group enterprise-card h-full rounded-xl border border-slate-200/90 bg-[#F5F8FC] p-5 hover:border-[#2463EB]/45 hover:shadow-md dark:border-white/10 dark:bg-[#07152F] dark:hover:border-[#39C7F4]/40">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2463EB]/10 text-[#2463EB] dark:bg-[#39C7F4]/15 dark:text-[#39C7F4]">
                    <Icon className="h-4.5 w-4.5 transition-transform duration-300 group-hover:scale-110" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-bold text-[#0B1E42] dark:text-white">
                    {c.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {c.desc}
                  </p>
                </div>
              </MotionReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
