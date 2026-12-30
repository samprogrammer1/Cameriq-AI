'use client';

import Link from 'next/link';
import { BrandLockup } from '@/components/landing/BrandLockup';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white pt-14 pb-8 dark:border-white/10 dark:bg-[#051126]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 pb-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <BrandLockup compact />
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              AI-powered CCTV monitoring for safer, smarter industrial operations.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0B1E42] dark:text-white">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li>
                <a href="#solutions" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
                  Solutions
                </a>
              </li>
              <li>
                <a href="#ai-modules" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
                  AI Modules
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#integration" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
                  Integrations
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0B1E42] dark:text-white">
              Company
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li>
                <a href="#about" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
                  About
                </a>
              </li>
              <li>
                <a href="#industries" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
                  Industries
                </a>
              </li>
              <li>
                <a href="#pricing" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
                  Pricing
                </a>
              </li>
              <li>
                <a href="#demo-request" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
                  Contact
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0B1E42] dark:text-white">
              Support
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li>
                <a href="#faq" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
                  FAQs
                </a>
              </li>
              <li>
                <Link href="/login" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
                  Customer Login
                </Link>
              </li>
              <li>
                <a href="#demo-request" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
                  Request a Demo
                </a>
              </li>
              <li>
                <Link href="/super-admin" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
                  Provider Console
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400 sm:flex-row">
          <p>© {new Date().getFullYear()} SBC × NOVYX Solutions. All rights reserved.</p>
          <p className="font-medium text-slate-700 dark:text-slate-300">
            A Technology Partnership between SBC and NOVYX Solutions.
          </p>
          <div className="flex items-center gap-4">
            <a href="#security" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
              Privacy Policy
            </a>
            <a href="#security" className="transition hover:text-[#2463EB] dark:hover:text-[#39C7F4]">
              Terms &amp; Conditions
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
