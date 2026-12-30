'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  Building2,
  Camera,
  CheckCircle2,
  ChevronDown,
  Flame,
  FlameKindling,
  HardHat,
  Layers,
  Mail,
  MapPin,
  ShieldCheck,
  Wind,
  X,
} from 'lucide-react';
import { PartnerLogosStrip } from '@/components/branding/PartnerBranding';
import { BRANDING } from '@/config/branding';

export const AI_MODULES = [
  {
    name: 'Fire Detection',
    tag: 'Real-Time Flame Monitoring',
    desc: 'Multi-frame flame detection with temporal confirmation, severity classification, and annotated evidence snapshots.',
    icon: Flame,
  },
  {
    name: 'Smoke Detection',
    tag: 'Early Haze & Smoke',
    desc: 'Detects early-stage smoke plumes across warehouses, electrical rooms, and industrial plant floors.',
    icon: Wind,
  },
  {
    name: 'Yellow Line / Zone Obstruction',
    tag: 'Pathway & Exit Compliance',
    desc: 'Monitors painted yellow safety lines, emergency exits, and restricted zones with configurable dwell timers.',
    icon: AlertOctagon,
  },
  {
    name: 'Helmet Detection',
    tag: 'PPE & Hard-Hat Safety',
    desc: 'Verifies safety helmet compliance in designated high-risk zones and generates actionable safety alerts.',
    icon: HardHat,
  },
  {
    name: 'Fire Extinguisher Visibility & Accessibility',
    tag: 'Asset Readiness',
    desc: 'Tracks fire extinguisher visibility, detects occlusion or removal, and monitors front access clearance.',
    icon: FlameKindling,
  },
];

export const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Connect Existing CCTV & NVRs',
    desc: 'Onboard RTSP, ONVIF, or multi-channel NVR/DVR streams without replacing existing camera hardware.',
  },
  {
    step: '02',
    title: 'Configure AI Modules & Zones',
    desc: 'Enable specific AI modules per camera, draw polygon detection/exclusion zones, and tune sensitivity.',
  },
  {
    step: '03',
    title: 'Receive Verified Incident Alerts',
    desc: 'Operators receive real-time alerts with annotated snapshots, escalation workflows, and audit trails.',
  },
];

export const INDUSTRIES = [
  { title: 'Manufacturing & Plants', desc: 'Fire, smoke, helmet compliance, and machine-aisle yellow-line monitoring.' },
  { title: 'Warehouses & Logistics', desc: 'Loading bay obstruction, emergency exit clearance, and extinguisher readiness.' },
  { title: 'Construction & Infrastructure', desc: 'Site-wide PPE compliance and restricted perimeter monitoring.' },
  { title: 'Healthcare & Commercial', desc: '24/7 corridor clearance, fire-safety readiness, and multi-site oversight.' },
];

export const FAQS = [
  {
    q: 'Do we need to replace our existing CCTV cameras or NVRs?',
    a: 'No. The platform connects directly to existing IP cameras, DVRs, and NVRs over RTSP and ONVIF.',
  },
  {
    q: 'Does each client organization get its own branded workspace?',
    a: 'Yes. Each client organization is provisioned with its own company name, logo, brand colors, isolated tenant data, and role-based access control.',
  },
  {
    q: 'Can we enable only specific AI modules per site or camera?',
    a: 'Yes. AI modules are independently entitled at the organization level and configured per camera with custom zones and thresholds.',
  },
  {
    q: 'How are false alerts prevented?',
    a: 'Temporal gating, exclusion zones, cooldown policies, and camera-health checks prevent camera disconnects or static lights from triggering false incidents.',
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="bg-slate-50 py-20 dark:bg-[#0D133E]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            Deployment Workflow
          </span>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">How It Works</h2>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            Turn existing CCTV infrastructure into an intelligent safety monitoring system in three steps.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {HOW_IT_WORKS.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-[#111928]"
            >
              <span className="inline-flex rounded-lg bg-[#2563EB]/10 px-3 py-1 font-mono text-xs font-bold text-[#2563EB]">
                STEP {item.step}
              </span>
              <h3 className="mt-4 text-lg font-bold">{item.title}</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function IndustriesSection() {
  return (
    <section id="industries" className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            Sector Coverage
          </span>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Built for Industrial Operations</h2>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {INDUSTRIES.map((ind) => (
            <div
              key={ind.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111928]"
            >
              <Building2 className="h-6 w-6 text-[#2563EB]" />
              <h3 className="mt-4 text-base font-bold">{ind.title}</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{ind.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AboutPartnershipSection() {
  return (
    <section id="partnership" className="bg-slate-50 py-20 dark:bg-[#0D133E]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-[#111928] lg:p-12">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                About Partnership
              </span>
              <h2 className="mt-2 text-3xl font-bold tracking-tight">
                {BRANDING.partnershipLine}
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <strong>SBC</strong> (Business / Solution Partner) and{' '}
                <strong>NOVYX Solutions</strong> (Technology Partner) jointly deliver this
                enterprise AI-Powered CCTV Monitoring Platform—combining industrial operational
                expertise with real-time computer vision, multi-tenant cloud/edge security, and
                dedicated client-branded workspaces.
              </p>
              <div className="mt-6 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 dark:border-slate-700">
                  <ShieldCheck className="h-4 w-4 text-emerald-500" />
                  Multi-Tenant Isolation &amp; RBAC
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 dark:border-slate-700">
                  <Camera className="h-4 w-4 text-[#2563EB]" />
                  Works with Existing RTSP / ONVIF / NVR
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 dark:border-slate-700">
                  <Layers className="h-4 w-4 text-[#2563EB]" />
                  Client-Branded Workspaces
                </span>
              </div>
            </div>
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/70 p-8 dark:border-slate-800 dark:bg-slate-900/50">
              <PartnerLogosStrip showRoles />
              <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
                {BRANDING.productSubtitle}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  return (
    <section id="faqs" className="py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            Frequently Asked Questions
          </span>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Platform &amp; Deployment FAQs</h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const open = openIdx === idx;
            return (
              <div
                key={item.q}
                className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111928]"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(open ? null : idx)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
                </button>
                {open && (
                  <div className="border-t border-slate-100 px-5 py-3 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-300">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function ContactSection({ onSubmitted }: { onSubmitted?: () => void }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setErr(null);
    try {
      const res = await fetch(`${apiBase}/billing/inquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, message }),
      });
      if (!res.ok) throw new Error('Unable to submit inquiry');
      setDone(true);
      setFullName('');
      setEmail('');
      setMessage('');
      onSubmitted?.();
    } catch {
      setErr('Unable to submit request right now. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="contact" className="bg-slate-50 py-20 dark:bg-[#0D133E]">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            Contact &amp; Demo
          </span>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">
            Request an Enterprise Demo
          </h2>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            Connect with the <strong>SBC × NOVYX Solutions</strong> team to schedule a live walkthrough
            and provision a dedicated workspace for your organization.
          </p>
          <div className="mt-6 space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#2563EB]" />
              On-Premises, Hybrid Edge, or Cloud SaaS Deployment
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#2563EB]" />
              {BRANDING.partnershipLine}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111928]"
        >
          {done && (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-500">
              <CheckCircle2 className="h-4 w-4" />
              Demo request received. Our partnership team will reach out shortly.
            </div>
          )}
          {err && <p className="text-sm text-red-500">{err}</p>}
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your Name & Company"
            className="w-full rounded-xl border border-slate-200 bg-transparent px-4 py-2.5 text-sm dark:border-slate-700"
          />
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Work Email"
            className="w-full rounded-xl border border-slate-200 bg-transparent px-4 py-2.5 text-sm dark:border-slate-700"
          />
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us about your cameras, sites, and required AI modules..."
            className="w-full rounded-xl border border-slate-200 bg-transparent p-4 text-sm dark:border-slate-700"
          />
          <button
            type="submit"
            disabled={sending}
            className="w-full rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            {sending ? 'Submitting...' : 'Request a Demo'}
          </button>
        </form>
      </div>
    </section>
  );
}

export function PlayFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white py-10 dark:border-slate-800 dark:bg-[#090E34]">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-2 sm:items-start">
          <PartnerLogosStrip compact />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {BRANDING.partnershipLine} · {BRANDING.productSubtitle}
          </p>
        </div>
        <div className="flex items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
          <Link href="/login" className="hover:text-[#2563EB]">
            Customer Login
          </Link>
          <Link href="/super-admin" className="hover:text-[#2563EB]">
            Super Admin Console
          </Link>
        </div>
      </div>
    </footer>
  );
}

export function DemoModal({
  planName,
  planCode,
  onClose,
}: {
  planName: string;
  planCode: string;
  onClose: () => void;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(`Interested in ${planName} package.`);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`${apiBase}/billing/inquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, message, planCode }),
      });
      if (res.ok) setDone(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-[#111928]">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">Request Demo — {planName}</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>
        {done ? (
          <div className="mt-4 space-y-3 text-sm">
            <p className="text-emerald-500">Thank you! Your demo request has been submitted.</p>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-[#2563EB] py-2.5 text-sm font-semibold text-white"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your Name & Company"
              className="w-full rounded-xl border border-slate-200 bg-transparent px-3.5 py-2.5 text-sm dark:border-slate-700"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Work Email"
              className="w-full rounded-xl border border-slate-200 bg-transparent px-3.5 py-2.5 text-sm dark:border-slate-700"
            />
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-transparent p-3 text-sm dark:border-slate-700"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#2563EB] py-2.5 text-sm font-semibold text-white"
            >
              {submitting ? 'Submitting...' : 'Submit Demo Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
