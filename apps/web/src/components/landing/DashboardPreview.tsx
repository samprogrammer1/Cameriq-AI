'use client';

import {
  AlertTriangle,
  BarChart3,
  Bell,
  Camera,
  CheckCircle2,
  Cpu,
  FileText,
  Headphones,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Users,
  Video,
  Zap,
} from 'lucide-react';
import { BrandLockup } from '@/components/landing/BrandLockup';

const EXCELLENCE_ITEMS = [
  { title: 'Real-Time', subtitle: 'Alerts', icon: ShieldCheck },
  { title: 'Easy', subtitle: 'Integration', icon: Zap },
  { title: 'Powerful', subtitle: 'Analytics', icon: BarChart3 },
  { title: 'Dedicated', subtitle: 'Support', icon: Headphones },
];

export function DashboardPreview() {
  return (
    <div id="platform-preview" className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
      {/* Left: Light Safety Overview Dashboard Card (Matches Reference) */}
      <div className="overflow-hidden rounded-2xl border border-white/25 bg-white text-slate-900 shadow-2xl lg:col-span-6">
        <div className="grid grid-cols-12">
          {/* Mini Sidebar */}
          <div className="col-span-4 border-r border-slate-200 bg-slate-50 p-3 sm:p-4">
            <div className="pb-3">
              <BrandLockup compact tone="light" />
            </div>
            <div className="space-y-1 text-[11px]">
              {[
                ['Overview', LayoutDashboard, true],
                ['Live Monitoring', Video, false],
                ['Events & Alerts', Bell, false],
                ['Reports', FileText, false],
                ['Users & Permissions', Users, false],
                ['Settings', Settings, false],
              ].map(([label, IconComp, active]) => {
                const Icon = IconComp as React.ComponentType<{ className?: string }>;
                return (
                  <div
                    key={String(label)}
                    className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${
                      active
                        ? 'bg-gradient-to-r from-[#2463EB] to-[#3B82F6] font-semibold text-white'
                        : 'text-slate-600'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{String(label)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Main Overview Area */}
          <div className="col-span-8 p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900">Safety Overview</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-semibold text-[#16A36A]">
                  All Systems Operational
                </span>
              </div>
              <span className="rounded border border-slate-200 px-2 py-0.5 text-[10px] text-slate-600">
                All Sites ▾
              </span>
            </div>

            {/* 4 KPI Cards */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2">
                <Camera className="h-3.5 w-3.5 text-[#2463EB]" />
                <p className="mt-1 text-sm font-bold">24</p>
                <p className="text-[9px] text-slate-500">Total Cameras</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-emerald-50/50 p-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#16A36A]" />
                <p className="mt-1 text-sm font-bold">22</p>
                <p className="text-[9px] text-slate-500">Online</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-red-50/50 p-2">
                <AlertTriangle className="h-3.5 w-3.5 text-[#E34C4C]" />
                <p className="mt-1 text-sm font-bold">2</p>
                <p className="text-[9px] text-slate-500">Offline</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-indigo-50/50 p-2">
                <Cpu className="h-3.5 w-3.5 text-indigo-600" />
                <p className="mt-1 text-sm font-bold">5</p>
                <p className="text-[9px] text-slate-500">AI Modules</p>
              </div>
            </div>

            {/* 3 Camera Thumbnails */}
            <div className="mt-3 grid grid-cols-3 gap-2">
              {['CAM-01 · BAY', 'CAM-02 · AISLE', 'CAM-03 · EXIT'].map((cam) => (
                <div
                  key={cam}
                  className="relative overflow-hidden rounded-lg border border-slate-200 bg-[#07152F]"
                >
                  <img
                    src="/images/hero-factory-visual.png"
                    alt={cam}
                    className="aspect-[16/10] w-full object-cover opacity-80"
                  />
                  <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[8px] font-semibold text-white">
                    {cam}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Built for Industrial Excellence */}
      <div className="space-y-6 lg:col-span-6 lg:pl-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Built for Industrial Excellence
          </h2>
          <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-slate-300">
            A unified platform to monitor, detect and respond to safety risks across your sites and
            operations.
          </p>
        </div>

        <div className="grid grid-cols-2 divide-x divide-white/15 sm:grid-cols-4">
          {EXCELLENCE_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex flex-col items-center px-3 py-2 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#39C7F4]/35 bg-[#0B1E42] text-[#39C7F4]">
                  <Icon className="h-5 w-5" />
                </div>
                <p className="mt-2.5 text-xs font-semibold leading-tight text-white">
                  {item.title}
                  <br />
                  {item.subtitle}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
