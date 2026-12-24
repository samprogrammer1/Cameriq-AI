'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Camera,
  Check,
  Cpu,
  Flame,
  HardDrive,
  Lock,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth-store';
import {
  AboutSection,
  BlogSection,
  ClientsSection,
  ContactSection,
  FaqSection,
  PlayFooter,
  TestimonialsSection,
} from '@/components/landing/PlaySections';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

interface PlanModel {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string | null;
}

interface PublicPlan {
  id: string;
  code: string;
  name: string;
  tagline: string | null;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  maxCameras: number;
  maxUsers: number;
  maxAiModelsPerCam: number;
  storageGbLimit: number;
  allowedModelSlugs: string[];
  features: string[];
  isPopular: boolean;
  models: PlanModel[];
}

function formatPrice(amount: number, currency: string) {
  if (currency === 'INR') return `₹${amount.toLocaleString('en-IN')}`;
  return `$${amount.toLocaleString('en-US')}`;
}

export default function HomePage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const theme = useAuthStore((s) => s.theme);
  const toggleTheme = useAuthStore((s) => s.toggleTheme);

  const [sticky, setSticky] = useState(false);
  const [navbarOpen, setNavbarOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<string>('home');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [selectedPlan, setSelectedPlan] = useState<PublicPlan | null>(null);

  const scrollToSection = (id: string) => {
    setActiveNav(id);
    setNavbarOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    const onScroll = () => setSticky(window.scrollY >= 80);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['public-plans'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/billing/plans`);
      if (!res.ok) throw new Error('Failed to load packages');
      return res.json() as Promise<PublicPlan[]>;
    },
  });

  return (
    <div className="min-h-screen bg-white text-[#111928] dark:bg-[#090E34] dark:text-white">
      {/* Play Next.js Header */}
      <header
        className={`left-0 top-0 z-40 flex w-full items-center transition-all duration-300 ${
          sticky
            ? 'fixed z-50 border-b border-slate-200/80 bg-white/90 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-[#111928]/90'
            : 'absolute bg-transparent'
        }`}
      >
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors duration-300 ${
                sticky ? 'bg-[#3758F9] text-white' : 'bg-white text-[#3758F9]'
              }`}
            >
              <Video className="h-5 w-5" />
            </div>
            <span
              className={`text-lg font-bold tracking-tight transition-colors duration-300 ${
                sticky ? 'text-[#111928] dark:text-white' : 'text-white'
              }`}
            >
              Cameriq AI
            </span>
          </Link>

          <nav className="hidden items-center gap-1 text-sm font-medium md:flex">
            {[
              { id: 'home', label: 'Home' },
              { id: 'about', label: 'About' },
              { id: 'features', label: 'AI Modules' },
              { id: 'packages', label: 'Packages' },
              { id: 'faq', label: 'FAQ' },
              { id: 'contact', label: 'Contact' },
            ].map((tab) => {
              const isActive = activeNav === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => scrollToSection(tab.id)}
                  className={`relative rounded-lg px-4 py-2 transition-all duration-300 ${
                    sticky
                      ? isActive
                        ? 'bg-[#3758F9]/10 text-[#3758F9]'
                        : 'text-[#111928] hover:bg-slate-100 hover:text-[#3758F9] dark:text-white dark:hover:bg-slate-800'
                      : isActive
                        ? 'bg-white/20 text-white'
                        : 'text-white/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition-all duration-200 ${
                sticky
                  ? 'border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              href={accessToken ? '/dashboard' : '/login'}
              className={`hidden rounded-md px-5 py-2.5 text-sm font-medium transition-all duration-200 sm:inline-block ${
                sticky
                  ? 'bg-[#3758F9] text-white hover:bg-[#3758F9]/90'
                  : 'bg-white/15 text-white hover:bg-white hover:text-[#111928]'
              }`}
            >
              {accessToken ? 'Open Console' : 'Sign In'}
            </Link>

            <button
              type="button"
              onClick={() => setNavbarOpen((v) => !v)}
              className={`rounded-lg p-2 md:hidden ${sticky ? 'text-[#111928] dark:text-white' : 'text-white'}`}
            >
              {navbarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {navbarOpen && (
          <div className="tab-transition absolute left-0 top-full w-full border-b border-slate-200 bg-white px-6 py-4 shadow-lg dark:border-slate-800 dark:bg-[#111928] md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium">
              <button type="button" className="text-left" onClick={() => scrollToSection('home')}>
                Home
              </button>
              <button type="button" className="text-left" onClick={() => scrollToSection('features')}>
                AI Modules
              </button>
              <button type="button" className="text-left" onClick={() => scrollToSection('packages')}>
                Packages &amp; Pricing
              </button>
              <Link
                href={accessToken ? '/dashboard' : '/login'}
                className="rounded-md bg-[#3758F9] px-4 py-2 text-center text-white"
              >
                {accessToken ? 'Open Console' : 'Sign In'}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Play Next.js Hero Section */}
      <section id="home" className="relative overflow-hidden bg-[#3758F9] pt-[120px] md:pt-[140px] lg:pt-[165px]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[780px] text-center">
            <h1 className="mb-6 text-3xl font-bold leading-snug text-white sm:text-4xl sm:leading-snug lg:text-5xl lg:leading-[1.2]">
              Universal AI Video Intelligence for Existing CCTV &amp; NVR Systems
            </h1>
            <p className="mx-auto mb-9 max-w-[620px] text-base font-medium text-white/90 sm:text-lg sm:leading-[1.5]">
              Deploy Fire &amp; Smoke Detection, YellowGuard AI, ExtinguisherGuard AI, ANPR &amp; Worker Safety on
              your existing cameras with multi-site user roles and strict package controls.
            </p>
            <ul className="mb-12 flex flex-wrap items-center justify-center gap-4">
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('packages')}
                  className="inline-flex items-center justify-center rounded-md bg-white px-7 py-[14px] text-base font-semibold text-[#111928] shadow-md transition hover:bg-slate-100"
                >
                  View Packages &amp; Camera Limits
                </button>
              </li>
              <li>
                <Link
                  href={accessToken ? '/dashboard' : '/login'}
                  className="inline-flex items-center justify-center rounded-md bg-white/[0.14] px-7 py-[14px] text-base font-semibold text-white transition hover:bg-white hover:text-[#111928]"
                >
                  {accessToken ? 'Go to Dashboard' : 'Client Organization Login'}
                </Link>
              </li>
            </ul>
          </div>

          {/* Play Next.js Hero Dashboard Preview Image */}
          <div className="mx-auto max-w-[960px] rounded-t-2xl border border-b-0 border-white/25 bg-white/15 p-2.5 pb-0 shadow-2xl backdrop-blur-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-dashboard.png"
              alt="Cameriq AI Operations Overview Dashboard"
              className="block w-full rounded-t-xl object-cover object-top"
            />
          </div>
        </div>
      </section>

      {/* Play Next.js Features Section */}
      <section id="features" className="pb-14 pt-20 lg:pb-[70px] lg:pt-[100px]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-[600px] text-center">
            <span className="mb-2 block text-base font-semibold text-[#3758F9]">Features</span>
            <h2 className="mb-3 text-3xl font-bold text-[#111928] dark:text-white sm:text-4xl">
              Enterprise AI Capabilities
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-400">
              Built for factories, warehouses, retail, parking, and offices without replacing existing cameras.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="group">
              <div className="mb-6 flex h-[64px] w-[64px] items-center justify-center rounded-2xl bg-[#3758F9] text-white shadow-md">
                <Flame className="h-7 w-7" />
              </div>
              <h3 className="mb-2.5 text-lg font-bold">FireGuard &amp; Smoke AI</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                High-accuracy fire &amp; smoke detection with instant WebSocket alerts, snapshot capture &amp; persistent siren.
              </p>
            </div>

            <div className="group">
              <div className="mb-6 flex h-[64px] w-[64px] items-center justify-center rounded-2xl bg-[#3758F9] text-white shadow-md">
                <Camera className="h-7 w-7" />
              </div>
              <h3 className="mb-2.5 text-lg font-bold">YellowGuard &amp; ExtinguisherGuard</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Monitors yellow-line pathway obstructions, emergency exits, and fire extinguisher visibility/access.
              </p>
            </div>

            <div className="group">
              <div className="mb-6 flex h-[64px] w-[64px] items-center justify-center rounded-2xl bg-[#3758F9] text-white shadow-md">
                <ShieldCheck className="h-7 w-7" />
              </div>
              <h3 className="mb-2.5 text-lg font-bold">Multi-Site User &amp; Role Control</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Organization owners create separate operator accounts and custom roles for 2–3+ plant/warehouse locations.
              </p>
            </div>

            <div className="group">
              <div className="mb-6 flex h-[64px] w-[64px] items-center justify-center rounded-2xl bg-[#3758F9] text-white shadow-md">
                <Lock className="h-7 w-7" />
              </div>
              <h3 className="mb-2.5 text-lg font-bold">Package-Locked AI Models</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Super Admin provisions each organization with exact camera quotas and only their licensed AI models.
              </p>
            </div>
          </div>
        </div>
      </section>

      <AboutSection onScrollTo={scrollToSection} />

      {/* Play Next.js CTA Section */}
      <section className="relative overflow-hidden bg-[#3758F9] py-16">
        <div className="mx-auto max-w-4xl px-4 text-center text-white">
          <h2 className="mb-3 text-3xl font-bold sm:text-4xl">
            Ready to Connect Your Existing CCTV Cameras?
          </h2>
          <p className="mx-auto mb-7 max-w-xl text-base text-white/90">
            Already provisioned with a Cameriq AI package? Sign in to manage your cameras, sites, and AI safety rules.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              href={accessToken ? '/dashboard' : '/login'}
              className="rounded-md bg-[#13C296] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#13C296]/90"
            >
              {accessToken ? 'Open Organization Console' : 'Client Organization Login'}
            </Link>
          </div>
        </div>
      </section>

      {/* Play Next.js Pricing Section */}
      <section id="packages" className="bg-[#F4F7FF] py-20 dark:bg-[#111928] lg:py-[100px]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-10 max-w-[600px] text-center">
            <span className="mb-2 block text-base font-semibold text-[#3758F9]">Pricing Table</span>
            <h2 className="mb-3 text-3xl font-bold text-[#111928] dark:text-white sm:text-4xl">
              Packages, Camera Limits &amp; AI Models
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-400">
              Choose the plan that fits your camera count and required AI safety modules.
            </p>

            <div className="mt-6 inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-700 dark:bg-[#1F2A37]">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`rounded-md px-5 py-2 text-xs font-semibold transition ${
                  billingCycle === 'monthly'
                    ? 'bg-[#3758F9] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`rounded-md px-5 py-2 text-xs font-semibold transition ${
                  billingCycle === 'yearly'
                    ? 'bg-[#3758F9] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Yearly (Save 2 Months)
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-[460px] animate-pulse rounded-xl bg-white dark:bg-[#1F2A37]"
                />
              ))}
            </div>
          ) : (
            <div className="-mx-4 flex flex-wrap justify-center">
              {plans.map((plan) => {
                const price = billingCycle === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice;
                return (
                  <div key={plan.id} className="w-full px-4 md:w-1/2 lg:w-1/3">
                    <div className="relative z-10 mb-10 flex h-full flex-col overflow-hidden rounded-xl bg-white px-7 py-10 shadow-[0px_0px_40px_0px_rgba(0,0,0,0.08)] dark:bg-[#1F2A37] sm:p-10">
                      {plan.isPopular && (
                        <p className="absolute right-[-48px] top-[52px] inline-block -rotate-90 rounded-bl-md rounded-tl-md bg-[#3758F9] px-5 py-1.5 text-xs font-semibold text-white">
                          Recommended
                        </p>
                      )}

                      <span className="mb-2 block text-xl font-semibold text-[#111928] dark:text-white">
                        {plan.name}
                      </span>
                      {plan.tagline && (
                        <p className="mb-5 min-h-[36px] text-xs text-slate-500 dark:text-slate-400">
                          {plan.tagline}
                        </p>
                      )}

                      <h3 className="mb-6 text-4xl font-bold text-[#111928] dark:text-white">
                        <span>{formatPrice(price, plan.currency)}</span>
                        <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                          {' '}
                          / {billingCycle === 'monthly' ? 'Month' : 'Year'}
                        </span>
                      </h3>

                      {/* Camera / User / Storage Limits */}
                      <div className="mb-6 grid grid-cols-2 gap-2 text-xs">
                        <div className="flex items-center gap-2 rounded-lg bg-[#F4F7FF] px-3 py-2 dark:bg-slate-800">
                          <Camera className="h-3.5 w-3.5 text-[#3758F9]" />
                          <span>
                            <strong>{plan.maxCameras}</strong> Cameras
                          </span>
                        </div>
                        <div className="flex items-center gap-2 rounded-lg bg-[#F4F7FF] px-3 py-2 dark:bg-slate-800">
                          <Users className="h-3.5 w-3.5 text-emerald-500" />
                          <span>
                            <strong>{plan.maxUsers}</strong> Users
                          </span>
                        </div>
                        <div className="flex items-center gap-2 rounded-lg bg-[#F4F7FF] px-3 py-2 dark:bg-slate-800">
                          <Cpu className="h-3.5 w-3.5 text-amber-500" />
                          <span>
                            <strong>{plan.maxAiModelsPerCam}</strong> AI / Cam
                          </span>
                        </div>
                        <div className="flex items-center gap-2 rounded-lg bg-[#F4F7FF] px-3 py-2 dark:bg-slate-800">
                          <HardDrive className="h-3.5 w-3.5 text-purple-500" />
                          <span>
                            <strong>{plan.storageGbLimit} GB</strong>
                          </span>
                        </div>
                      </div>

                      {/* Included AI Models */}
                      <div className="mb-5">
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Included AI Models ({plan.models.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {plan.models.map((m) => (
                            <span
                              key={m.slug}
                              className="rounded-md bg-[#3758F9]/10 px-2 py-0.5 text-[11px] font-medium text-[#3758F9]"
                            >
                              {m.name.split(' (')[0]}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Features */}
                      <div className="mb-8 flex-1 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                        {plan.features.map((offer, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3758F9]" />
                            <span>{offer}</span>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedPlan(plan)}
                        className="w-full cursor-pointer rounded-md bg-[#3758F9] px-7 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#3758F9]/90"
                      >
                        Choose {plan.name}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <TestimonialsSection />
      <FaqSection />
      <BlogSection />
      <ContactSection />
      <ClientsSection />
      <PlayFooter onScrollTo={scrollToSection} />

      {/* Provisioning Info Modal */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="tab-transition w-full max-w-md rounded-xl bg-white p-6 text-[#111928] shadow-xl dark:bg-[#1F2A37] dark:text-white">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold">{selectedPlan.name} Package</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatPrice(
                    billingCycle === 'monthly' ? selectedPlan.monthlyPrice : selectedPlan.yearlyPrice,
                    selectedPlan.currency,
                  )}{' '}
                  / {billingCycle === 'monthly' ? 'Month' : 'Year'} · {selectedPlan.maxCameras} Cameras ·{' '}
                  {selectedPlan.maxUsers} Users
                </p>
              </div>
              <button type="button" onClick={() => setSelectedPlan(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <div className="mt-4 rounded-lg bg-[#F4F7FF] p-4 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <p className="font-semibold text-[#111928] dark:text-white">Enterprise Organization Provisioning</p>
              <p className="mt-1">
                Organizations are provisioned by our onboarding team with your chosen package, camera limit, and
                licensed AI models. Once provisioned, your Organization Owner can log in and add site-specific users &amp;
                roles.
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium dark:border-slate-600"
              >
                Close
              </button>
              <Link
                href="/login"
                className="rounded-md bg-[#3758F9] px-4 py-2 text-xs font-semibold text-white"
              >
                Client Sign In
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
