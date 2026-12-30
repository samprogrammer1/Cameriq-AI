'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { MotionReveal } from '@/components/landing/MotionReveal';

const FAQ_ITEMS = [
  {
    q: 'Does the platform require new CCTV cameras?',
    a: 'No, if your existing IP cameras or NVR/DVR systems provide compatible RTSP or ONVIF streams. Compatibility is confirmed during infrastructure assessment.',
  },
  {
    q: 'Can existing IP cameras be connected?',
    a: 'Yes. Compatible IP cameras can be registered individually or in bulk using RTSP URLs, ONVIF discovery, or NVR channel imports.',
  },
  {
    q: 'Does it support RTSP and ONVIF?',
    a: 'Yes. RTSP streams and ONVIF-compatible devices on supported networks can be configured per site and camera.',
  },
  {
    q: 'Which AI safety modules are available?',
    a: 'Five independent modules are available: Fire Detection, Smoke Detection, Yellow Line / Zone Obstruction, Helmet Detection, and Fire Extinguisher Visibility & Accessibility.',
  },
  {
    q: 'Can different factories have separate dashboards?',
    a: 'Yes. Each client organization receives its own branded workspace, and multiple factories or plants can be organized as separate sites within the workspace.',
  },
  {
    q: 'Can we restrict users to specific cameras or sites?',
    a: 'Yes. Role-based access control supports site-level and camera-level permissions across owners, admins, safety managers, supervisors, operators, viewers, and auditors.',
  },
  {
    q: 'How are safety alerts delivered?',
    a: 'Alerts appear in real time in the dashboard via WebSockets and can also be routed through configurable notification rules and webhooks.',
  },
  {
    q: 'Can monitoring modules be enabled independently?',
    a: 'Yes. Modules are entitled independently per organization and can be enabled or disabled per camera with separate confidence thresholds and detection zones.',
  },
  {
    q: 'What happens if a camera disconnects?',
    a: 'Camera health monitoring marks the stream offline/unavailable. For example, Fire Extinguisher Visibility explicitly treats camera disconnection as CAMERA_UNAVAILABLE rather than a missing-extinguisher alert.',
  },
  {
    q: 'Can reports be exported?',
    a: 'Yes. Authorized users can generate operational reports and export them in CSV and printable PDF formats.',
  },
  {
    q: 'How can we request a demo?',
    a: 'Use the Request a Demo form below to share your site, camera count, and modules of interest.',
  },
  {
    q: 'How is customer data separated?',
    a: 'All organizations are strictly isolated by organization ID at the database, API authorization, WebSocket, and branding levels.',
  },
];

export function FAQAccordion() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section id="faq" className="relative bg-white py-20 dark:bg-[#0B1E42]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <MotionReveal className="mb-10 text-center">
          <span className="inline-flex items-center rounded-full border border-[#2463EB]/20 bg-[#2463EB]/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#2463EB] dark:border-[#39C7F4]/25 dark:bg-[#39C7F4]/10 dark:text-[#39C7F4]">
            Support &amp; Technical FAQs
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1E42] dark:text-white sm:text-4xl">
            Frequently Asked Questions
          </h2>
        </MotionReveal>

        <MotionReveal delay={80} className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={item.q}
                className={`rounded-xl border transition-colors ${
                  isOpen
                    ? 'border-[#2463EB]/45 bg-[#F5F8FC] dark:border-[#39C7F4]/40 dark:bg-[#07152F]'
                    : 'border-slate-200/90 bg-[#F5F8FC] hover:border-slate-300 dark:border-white/10 dark:bg-[#07152F] dark:hover:border-white/20'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-[#0B1E42] dark:text-white"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 dark:text-slate-400 ${
                      isOpen ? 'rotate-180 text-[#2463EB] dark:text-[#39C7F4]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-200/80 px-5 py-3.5 text-sm leading-relaxed text-slate-600 dark:border-white/10 dark:text-slate-300">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </MotionReveal>
      </div>
    </section>
  );
}
