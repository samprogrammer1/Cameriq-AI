'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown, Menu, Moon, Sun, User, X } from 'lucide-react';
import { BrandLockup } from '@/components/landing/BrandLockup';
import { useAuthStore } from '@/stores/auth-store';

const DROPDOWN_MENUS = {
  solutions: [
    { label: 'Platform Overview', href: '#solutions' },
    { label: 'CCTV & NVR Integration', href: '#integration' },
    { label: 'Enterprise Capabilities', href: '#capabilities' },
    { label: 'Security & Governance', href: '#security' },
  ],
  modules: [
    { label: 'Fire Detection', href: '#module-fire' },
    { label: 'Smoke Detection', href: '#module-smoke' },
    { label: 'Yellow Line Monitoring', href: '#module-yellow' },
    { label: 'Helmet Detection', href: '#module-helmet' },
    { label: 'Extinguisher Monitoring', href: '#module-extinguisher' },
  ],
  industries: [
    { label: 'Manufacturing', href: '#industries' },
    { label: 'Warehousing & Logistics', href: '#industries' },
    { label: 'Construction', href: '#industries' },
    { label: 'Industrial Plants', href: '#industries' },
    { label: 'Commercial Facilities', href: '#industries' },
  ],
};

export function Navbar() {
  const theme = useAuthStore((s) => s.theme);
  const toggleTheme = useAuthStore((s) => s.toggleTheme);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<'solutions' | 'modules' | 'industries' | null>(null);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6">
      <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-3 rounded-full border border-white/70 bg-white/95 px-4 shadow-lg backdrop-blur-md dark:border-slate-700/80 dark:bg-white/95 sm:px-5">
        {/* Left: Unified SBC | NOVYX Lockup + Platform Label */}
        <div className="flex items-center gap-3">
          <a href="#home" aria-label="SBC x NOVYX Home" className="shrink-0">
            <BrandLockup compact tone="light" />
          </a>
          <span
            aria-hidden="true"
            className="hidden h-5 w-px bg-slate-300 xl:inline-block"
          />
          <span className="hidden text-[11px] font-medium text-slate-600 xl:inline-block">
            AI-Powered CCTV Monitoring Platform
          </span>
        </div>

        {/* Center Nav */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          <a
            href="#home"
            className="rounded-md bg-[#3B82F6] px-3 py-1 text-xs font-semibold text-white shadow-xs transition hover:bg-[#2563EB]"
          >
            Home
          </a>

          {(
            [
              ['solutions', 'Solutions'],
              ['modules', 'AI Modules'],
              ['industries', 'Industries'],
            ] as const
          ).map(([key, label]) => (
            <div
              key={key}
              className="relative"
              onMouseEnter={() => setOpenMenu(key)}
              onMouseLeave={() => setOpenMenu(null)}
            >
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === key ? null : key)}
                aria-expanded={openMenu === key}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-[#2463EB]"
              >
                {label}
                <ChevronDown className="h-3 w-3 opacity-70" />
              </button>
              {openMenu === key && (
                <div className="absolute left-0 top-full mt-1 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                  {DROPDOWN_MENUS[key].map((item) => (
                    <a
                      key={item.label}
                      href={item.href}
                      onClick={() => setOpenMenu(null)}
                      className="block rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-[#2463EB]"
                    >
                      {item.label}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}

          <a
            href="#pricing"
            className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-[#2463EB]"
          >
            Pricing
          </a>
          <a
            href="#about"
            className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-[#2463EB]"
          >
            About
          </a>
          <a
            href="#faq"
            className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-[#2463EB]"
          >
            Support
          </a>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            href="/login"
            className="hidden items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 sm:inline-flex"
          >
            <User className="h-3.5 w-3.5 text-slate-500" />
            Customer Login
          </Link>

          <a
            href="#demo-request"
            className="hidden items-center gap-1.5 rounded-full bg-[#1E63F6] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1D4ED8] sm:inline-flex"
          >
            Request a Demo
            <ArrowRight className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle mobile menu"
            className="rounded-full border border-slate-200 p-1.5 text-slate-700 lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="mx-auto mt-2 max-w-[1380px] rounded-2xl border border-slate-200 bg-white p-4 text-slate-800 shadow-xl lg:hidden">
          <div className="grid grid-cols-2 gap-2 text-xs font-medium">
            <a href="#home" onClick={() => setMobileOpen(false)} className="rounded-lg bg-blue-50 px-3 py-2 font-semibold text-[#2463EB]">Home</a>
            <a href="#solutions" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-100">Solutions</a>
            <a href="#ai-modules" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-100">AI Modules</a>
            <a href="#industries" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-100">Industries</a>
            <a href="#pricing" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-100">Pricing</a>
            <a href="#about" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-100">About</a>
            <a href="#faq" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-100">Support</a>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Link
              href="/login"
              className="flex-1 rounded-full border border-slate-300 py-2 text-center text-xs font-semibold"
            >
              Customer Login
            </Link>
            <a
              href="#demo-request"
              onClick={() => setMobileOpen(false)}
              className="flex-1 rounded-full bg-[#1E63F6] py-2 text-center text-xs font-semibold text-white"
            >
              Request a Demo
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
