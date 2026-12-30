'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Play, ShieldCheck, X } from 'lucide-react';
import { DashboardPreview } from '@/components/landing/DashboardPreview';
import { ModuleStrip } from '@/components/landing/ModuleStrip';

export function HeroSection() {
  const [videoOpen, setVideoOpen] = useState(false);
  const [allowAutoplayVideo, setAllowAutoplayVideo] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const navConn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (reducedMotion || navConn?.saveData) {
      setAllowAutoplayVideo(false);
    }
  }, []);

  return (
    <section
      id="home"
      className="relative overflow-hidden bg-[#051126] text-white"
    >
      {/* Right-aligned Industrial Hero Visual + AI Demo Video (with Poster Fallback) */}
      <div className="pointer-events-none relative mx-auto max-w-[1440px]">
        <div className="hidden lg:block lg:absolute lg:right-0 lg:top-10 lg:h-[520px] lg:w-[62%]">
          {allowAutoplayVideo ? (
            <video
              src="/videos/hero-industrial-demo.mp4"
              poster="/images/hero-factory-visual.png"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-label="Demonstration of AI-powered industrial CCTV safety monitoring"
              className="h-full w-full object-cover object-center opacity-90"
            />
          ) : (
            <img
              src="/images/hero-factory-visual.png"
              alt="Industrial factory interior with overhead CCTV dome camera and AI safety detection boxes"
              className="h-full w-full object-cover object-right"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#051126] via-[#051126]/40 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#051126] via-transparent to-[#051126]/45" />
          <span className="absolute bottom-4 right-5 rounded-md border border-white/15 bg-[#051126]/75 px-2.5 py-1 font-mono text-[10px] tracking-wide text-slate-300 backdrop-blur-sm">
            DEMO SIMULATION · AI CCTV OVERLAY
          </span>
        </div>
      </div>

      {/* Hero Foreground Content */}
      <div className="relative mx-auto max-w-[1380px] px-4 pb-10 pt-28 sm:px-6 lg:px-8 lg:pt-32">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left Copy */}
          <div className="space-y-5 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#39C7F4]/30 bg-[#0B1E42]/80 px-3.5 py-1.5 text-xs font-medium text-slate-200">
              <ShieldCheck className="h-3.5 w-3.5 text-[#39C7F4]" />
              <span>Smarter Safety. Safer Tomorrow.</span>
            </div>

            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[52px]">
              Intelligent Safety
              <br />
              Monitoring for
              <br />
              <span className="text-[#39C7F4]">Industrial Operations</span>
            </h1>

            <p className="max-w-lg text-sm leading-relaxed text-slate-300 sm:text-base">
              Transform your existing CCTV infrastructure into a powerful AI-driven safety system.
              Detect risks, prevent incidents, and keep your workplace secure.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row">
              <a
                href="#demo-request"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1E63F6] px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-[#1D4ED8]"
              >
                Request a Demo
                <ArrowRight className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => setVideoOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                <Play className="h-3.5 w-3.5" />
                Watch Video
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Hero Visual */}
          <div className="relative overflow-hidden rounded-2xl border border-white/15 lg:hidden">
            {allowAutoplayVideo ? (
              <video
                src="/videos/hero-industrial-demo.mp4"
                poster="/images/hero-factory-visual.png"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="Demonstration of AI-powered industrial CCTV safety monitoring"
                className="aspect-video w-full object-cover"
              />
            ) : (
              <img
                src="/images/hero-factory-visual.png"
                alt="Industrial factory interior with overhead CCTV dome camera and AI safety detection boxes"
                className="w-full object-cover"
              />
            )}
            <span className="absolute bottom-2.5 right-2.5 rounded border border-white/15 bg-[#051126]/80 px-2 py-0.5 font-mono text-[9px] text-slate-300">
              DEMO SIMULATION
            </span>
          </div>
        </div>

        {/* 5-Module Horizontal Glass Strip */}
        <div className="mt-10 lg:mt-16">
          <ModuleStrip />
        </div>

        {/* Lower Dashboard Preview + Built for Industrial Excellence */}
        <div className="mt-10">
          <DashboardPreview />
        </div>
      </div>

      {/* Curved Wave Transition + Discreet Partnership Attribution */}
      <div className="relative -mt-4">
        <svg
          viewBox="0 0 1440 72"
          preserveAspectRatio="none"
          className="block h-12 w-full sm:h-16"
          aria-hidden="true"
        >
          <path
            d="M0,24 C360,72 1080,0 1440,36 L1440,72 L0,72 Z"
            className="fill-[#F5F8FC] dark:fill-[#0B1E42]"
          />
        </svg>
        <div className="bg-[#F5F8FC] pb-6 text-center text-xs font-medium text-slate-600 dark:bg-[#0B1E42] dark:text-slate-300">
          A Technology Partnership between SBC and NOVYX Solutions
        </div>
      </div>

      {/* Watch Video Walkthrough Modal */}
      {videoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="SBC × NOVYX AI CCTV Monitoring Walkthrough"
        >
          <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-[#051126] text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div>
                <p className="text-sm font-semibold">
                  SBC × NOVYX — AI-Powered CCTV Monitoring Demonstration
                </p>
                <p className="text-[11px] text-slate-400">
                  Simulated industrial demonstration showing Fire, Smoke, Helmet, and Zone Violation overlays
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVideoOpen(false)}
                aria-label="Close video modal"
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5">
              <video
                src="/videos/hero-industrial-demo.mp4"
                poster="/images/hero-factory-visual.png"
                controls
                autoPlay
                muted
                loop
                playsInline
                className="aspect-video w-full rounded-xl border border-white/10 bg-black object-cover"
              />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
                <span>
                  Connect existing RTSP/ONVIF/NVR cameras and monitor Fire, Smoke, Yellow Lines,
                  Helmets, and Extinguishers from one workspace.
                </span>
                <a
                  href="#demo-request"
                  onClick={() => setVideoOpen(false)}
                  className="rounded-full bg-[#1E63F6] px-4 py-2 font-semibold text-white transition hover:bg-[#1D4ED8]"
                >
                  Request Live Demo
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
