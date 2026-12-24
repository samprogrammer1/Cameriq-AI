'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  Factory,
  HelpCircle,
  Mail,
  MapPin,
  Shield,
  Star,
  Video,
  Warehouse,
} from 'lucide-react';

export function AboutSection({ onScrollTo }: { onScrollTo: (id: string) => void }) {
  return (
    <section id="about" className="bg-[#F9FAFB] pb-16 pt-20 dark:bg-[#111928] lg:pb-20 lg:pt-[110px]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="-mx-4 flex flex-wrap items-center">
          <div className="w-full px-4 lg:w-1/2">
            <div className="mb-12 max-w-[540px] lg:mb-0">
              <span className="mb-2 block text-sm font-semibold text-[#3758F9]">About Cameriq AI</span>
              <h2 className="mb-5 text-3xl font-bold leading-tight text-[#111928] dark:text-white sm:text-[40px] sm:leading-[1.2]">
                Upgrade Existing CCTV Without Replacing Hardware.
              </h2>
              <p className="mb-8 text-base leading-relaxed text-slate-600 dark:text-slate-400">
                Cameriq AI connects directly to your existing RTSP, ONVIF, DVR, and NVR streams to turn passive
                surveillance into real-time fire, pathway, extinguisher, vehicle, and worker safety intelligence.
                <br />
                <br />
                Every organization is provisioned with strict tenant isolation, camera limits, and package-locked AI
                models — while organization owners manage their own multi-site operators and custom roles.
              </p>

              <button
                type="button"
                onClick={() => onScrollTo('packages')}
                className="inline-flex items-center justify-center rounded-md bg-[#3758F9] px-7 py-3 text-base font-medium text-white transition hover:bg-[#3758F9]/90"
              >
                Explore Packages
              </button>
            </div>
          </div>

          <div className="w-full px-4 lg:w-1/2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#1F2A37]">
                  <Factory className="h-8 w-8 text-[#3758F9]" />
                  <h3 className="mt-4 text-lg font-bold">Manufacturing &amp; Plants</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Fire &amp; Smoke alerts, YellowGuard AI line obstruction, and PPE compliance on shop floors.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#1F2A37]">
                  <Warehouse className="h-8 w-8 text-[#13C296]" />
                  <h3 className="mt-4 text-lg font-bold">Warehouses &amp; Logistics</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Emergency exit clearance, ExtinguisherGuard visibility checks, and ANPR gate logs.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#1F2A37]">
                  <Building2 className="h-8 w-8 text-amber-500" />
                  <h3 className="mt-4 text-lg font-bold">Multi-Site RBAC</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Assign separate operators per plant or gate with 5-level organization, site, and camera permissions.
                  </p>
                </div>
                <div className="relative overflow-hidden rounded-xl bg-[#3758F9] p-6 text-white shadow-md">
                  <span className="block text-4xl font-extrabold">10+</span>
                  <span className="mt-1 block text-base font-semibold">Industries Supported</span>
                  <span className="mt-1 block text-xs text-white/80">
                    Cloud SaaS &amp; Self-Hosted Docker
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const TESTIMONIALS = [
  {
    quote:
      'We connected 28 existing Hikvision NVR cameras across two plants in under an hour. YellowGuard AI catches forklift blockages before safety audits.',
    name: 'Rajesh Kulkarni',
    role: 'VP Operations · Apex Manufacturing',
  },
  {
    quote:
      'Our warehouse supervisors at 3 different locations have separate logins and can only view their assigned site cameras. Zero hardware replacement needed.',
    name: 'Anita Deshmukh',
    role: 'Head of Security · Sunrise Logistics',
  },
  {
    quote:
      'ExtinguisherGuard and Fire Detection give our EHS team instant siren alerts and visual evidence clips whenever an extinguisher is blocked or missing.',
    name: 'Vikram Mehta',
    role: 'EHS Director · Horizon Industrial Park',
  },
];

export function TestimonialsSection() {
  return (
    <section className="bg-white py-20 dark:bg-[#090E34] lg:py-[100px]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-14 max-w-[600px] text-center">
          <span className="mb-2 block text-base font-semibold text-[#3758F9]">Testimonials</span>
          <h2 className="mb-3 text-3xl font-bold text-[#111928] dark:text-white sm:text-4xl">
            What Industrial Teams Say
          </h2>
          <p className="text-base text-slate-600 dark:text-slate-400">
            Trusted by safety officers, plant managers, and security teams running existing CCTV networks.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <div
              key={t.name}
              className="rounded-xl border border-slate-100 bg-white p-8 shadow-[0px_0px_40px_0px_rgba(0,0,0,0.06)] dark:border-slate-800 dark:bg-[#1F2A37]"
            >
              <div className="mb-4 flex gap-1 text-amber-400">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className="h-4 w-4 fill-current" />
                ))}
              </div>
              <p className="mb-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                &ldquo;{t.quote}&rdquo;
              </p>
              <div>
                <h4 className="text-sm font-bold text-[#111928] dark:text-white">{t.name}</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.role}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: 'Do we need to replace our existing CCTV cameras or NVR?',
    a: 'No. Cameriq AI connects to your existing IP cameras, DVRs, and NVRs via RTSP or ONVIF streams without purchasing new AI cameras.',
  },
  {
    q: 'How are organizations and user accounts managed?',
    a: 'Each organization is provisioned with its exact camera quota and licensed AI models. Your Organization Owner can then create separate operator accounts and custom roles for multiple sites.',
  },
  {
    q: 'Can different cameras run different AI models?',
    a: 'Yes. Every camera has independent AI configuration — e.g., Gate 1 can run ANPR + Vehicle Detection while Shop Floor 2 runs Fire + YellowGuard AI.',
  },
  {
    q: 'Can we deploy Cameriq AI on our own local server?',
    a: 'Yes. Cameriq AI supports both Cloud SaaS and Self-Hosted Docker Compose deployment so video streams stay inside your factory LAN.',
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="bg-[#F4F7FF] py-20 dark:bg-[#111928] lg:py-[100px]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-14 max-w-[600px] text-center">
          <span className="mb-2 block text-base font-semibold text-[#3758F9]">FAQ</span>
          <h2 className="mb-3 text-3xl font-bold text-[#111928] dark:text-white sm:text-4xl">
            Any Questions? Answered
          </h2>
          <p className="text-base text-slate-600 dark:text-slate-400">
            Everything you need to know about connecting cameras, packages, and multi-site access.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          {FAQS.map((item) => (
            <div key={item.q} className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#3758F9] text-white">
                <HelpCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="mb-2 text-lg font-bold text-[#111928] dark:text-white">{item.q}</h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{item.a}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const INSIGHTS = [
  {
    tag: 'Safety Guide',
    title: 'Preventing Warehouse Fire & Blocked Exits with Existing CCTV',
    desc: 'How YellowGuard AI and ExtinguisherGuard AI monitor clearance zones 24/7 without replacing legacy cameras.',
  },
  {
    tag: 'Architecture',
    title: 'Multi-Site RBAC: Managing 3 Plants from One Video Console',
    desc: 'Assigning site-scoped roles and camera-level permissions for EHS, HR, and Security operators.',
  },
  {
    tag: 'Edge AI',
    title: 'Why Local Video Processing + Cloud Alerts Saves 80% Bandwidth',
    desc: 'Process RTSP streams on your local factory server and sync only verified incidents and snapshots.',
  },
];

export function BlogSection() {
  return (
    <section id="insights" className="bg-white py-20 dark:bg-[#090E34] lg:py-[100px]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-14 max-w-[600px] text-center">
          <span className="mb-2 block text-base font-semibold text-[#3758F9]">Our Insights</span>
          <h2 className="mb-3 text-3xl font-bold text-[#111928] dark:text-white sm:text-4xl">
            Safety &amp; AI Implementation Guides
          </h2>
          <p className="text-base text-slate-600 dark:text-slate-400">
            Best practices for industrial video intelligence, compliance, and multi-camera rollouts.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {INSIGHTS.map((post) => (
            <div
              key={post.title}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md dark:border-slate-800 dark:bg-[#1F2A37]"
            >
              <span className="inline-block rounded bg-[#3758F9] px-3 py-1 text-xs font-semibold text-white">
                {post.tag}
              </span>
              <h3 className="mt-4 text-lg font-bold text-[#111928] dark:text-white">{post.title}</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {post.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ContactSection() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const res = await fetch(`${apiBase}/billing/inquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, message }),
      });
      if (!res.ok) throw new Error('Unable to send request. Please try again.');
      setSubmitted(true);
      setFullName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="bg-[#F4F7FF] py-20 dark:bg-[#111928] lg:py-[100px]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="-mx-4 flex flex-wrap items-center">
          <div className="w-full px-4 lg:w-7/12">
            <div className="mb-10 lg:mb-0">
              <span className="mb-2 block text-sm font-semibold uppercase tracking-wider text-[#3758F9]">
                Contact Us
              </span>
              <h2 className="mb-6 max-w-[420px] text-3xl font-bold text-[#111928] dark:text-white sm:text-4xl">
                Let&apos;s talk about your camera setup.
              </h2>

              <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="flex items-start gap-4">
                  <MapPin className="mt-1 h-6 w-6 text-[#3758F9]" />
                  <div>
                    <h4 className="text-base font-bold">Deployment Support</h4>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      Cloud SaaS &amp; On-Premise Factory Server Setup
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <Mail className="mt-1 h-6 w-6 text-[#3758F9]" />
                  <div>
                    <h4 className="text-base font-bold">Onboarding &amp; Sales</h4>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      sales@cameriq.ai
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="w-full px-4 lg:w-5/12">
            <div className="rounded-xl bg-white p-8 shadow-lg dark:bg-[#1F2A37] sm:p-10">
              <h3 className="mb-6 text-2xl font-bold text-[#111928] dark:text-white">
                Request Organization Demo
              </h3>
              {error && (
                <div className="mb-4 rounded-lg bg-red-500/10 p-3 text-xs text-red-500">{error}</div>
              )}
              {submitted ? (
                <div className="flex items-center gap-2 rounded-lg bg-emerald-500/15 p-4 text-sm font-medium text-emerald-500">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span>Thank you! Our onboarding team will contact you to provision your organization.</span>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">Full Name*</label>
                    <input
                      required
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Rahul Sharma"
                      className="w-full border-b border-slate-200 bg-transparent py-2.5 text-sm outline-none focus:border-[#3758F9] dark:border-slate-700"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">Work Email*</label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="rahul@company.com"
                      className="w-full border-b border-slate-200 bg-transparent py-2.5 text-sm outline-none focus:border-[#3758F9] dark:border-slate-700"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">
                      Cameras &amp; Required AI Modules*
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="e.g., 25 cameras, Fire Detection + YellowGuard AI"
                      className="w-full resize-none border-b border-slate-200 bg-transparent py-2.5 text-sm outline-none focus:border-[#3758F9] dark:border-slate-700"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-2 rounded-md bg-[#3758F9] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#3758F9]/90 disabled:opacity-50"
                  >
                    {submitting ? 'Sending...' : 'Send Request'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ClientsSection() {
  const sectors = [
    'Manufacturing Plants',
    'Warehouses',
    'Logistics Hubs',
    'Retail Chains',
    'Hospitals',
    'Construction Sites',
  ];
  return (
    <section className="bg-white py-12 dark:bg-[#090E34]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-8">
          {sectors.map((s) => (
            <div
              key={s}
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-400"
            >
              <Shield className="h-3.5 w-3.5 text-[#3758F9]" />
              {s}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PlayFooter({ onScrollTo }: { onScrollTo: (id: string) => void }) {
  return (
    <footer className="relative z-10 bg-[#090E34] pt-16 text-slate-400 lg:pt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="-mx-4 flex flex-wrap">
          <div className="w-full px-4 sm:w-1/2 lg:w-4/12">
            <div className="mb-10">
              <Link href="/" className="mb-5 inline-flex items-center gap-2.5 text-white">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3758F9] text-white">
                  <Video className="h-5 w-5" />
                </div>
                <span className="text-xl font-bold">Cameriq AI</span>
              </Link>
              <p className="mb-6 max-w-[290px] text-sm leading-relaxed text-slate-400">
                Universal AI Video Intelligence Platform transforming existing CCTV &amp; NVR cameras into an
                enterprise safety ecosystem.
              </p>
            </div>
          </div>

          <div className="w-full px-4 sm:w-1/2 lg:w-2/12">
            <div className="mb-10">
              <h4 className="mb-5 text-base font-semibold text-white">Platform</h4>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <button type="button" onClick={() => onScrollTo('home')} className="hover:text-white">
                    Home
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onScrollTo('about')} className="hover:text-white">
                    About Us
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onScrollTo('features')} className="hover:text-white">
                    AI Modules
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onScrollTo('packages')} className="hover:text-white">
                    Packages &amp; Pricing
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="w-full px-4 sm:w-1/2 lg:w-3/12">
            <div className="mb-10">
              <h4 className="mb-5 text-base font-semibold text-white">AI Safety Modules</h4>
              <ul className="space-y-2.5 text-sm">
                <li>Fire &amp; Smoke Detection</li>
                <li>YellowGuard AI (Pathways)</li>
                <li>ExtinguisherGuard AI</li>
                <li>ANPR &amp; Worker Safety PPE</li>
              </ul>
            </div>
          </div>

          <div className="w-full px-4 sm:w-1/2 lg:w-3/12">
            <div className="mb-10">
              <h4 className="mb-5 text-base font-semibold text-white">Client Access</h4>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link href="/login" className="hover:text-white">
                    Organization Sign In
                  </Link>
                </li>
                <li>
                  <button type="button" onClick={() => onScrollTo('faq')} className="hover:text-white">
                    FAQ
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onScrollTo('contact')} className="hover:text-white">
                    Request Onboarding
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 border-t border-white/10 py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs sm:flex-row sm:px-6 lg:px-8">
          <p>&copy; {new Date().getFullYear()} Cameriq AI. All rights reserved.</p>
          <p>Hardware-Agnostic AI Video Intelligence</p>
        </div>
      </div>
    </footer>
  );
}
