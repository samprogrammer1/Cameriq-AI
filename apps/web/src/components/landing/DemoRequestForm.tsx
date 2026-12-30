'use client';

import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { MotionReveal } from '@/components/landing/MotionReveal';

const MODULE_OPTIONS = [
  'Fire Detection',
  'Smoke Detection',
  'Yellow Line / Zone Obstruction',
  'Helmet Detection',
  'Fire Extinguisher Visibility',
];

export function DemoRequestForm({ initialPlanCode }: { initialPlanCode?: string }) {
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [industry, setIndustry] = useState('Manufacturing');
  const [sitesCount, setSitesCount] = useState('1');
  const [camerasCount, setCamerasCount] = useState('10-50');
  const [modules, setModules] = useState<string[]>(['Fire Detection', 'Yellow Line / Zone Obstruction']);
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

  const toggleModule = (mod: string) => {
    setModules((prev) => (prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot) return; // Spam trap
    if (!consent) {
      setError('Please acknowledge the privacy consent checkbox before submitting.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiBase}/billing/inquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          companyName: companyName.trim(),
          phone: phone.trim() || undefined,
          industry,
          sitesCount,
          camerasCount,
          modulesOfInterest: modules,
          planCode: initialPlanCode,
          message: message.trim() || 'Requesting an industrial CCTV AI monitoring demo.',
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Unable to submit demo request.');
      }
      setSubmitted(true);
      setFullName('');
      setCompanyName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="demo-request" className="relative bg-[#F5F8FC] py-20 dark:bg-[#07152F]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <MotionReveal className="mb-10 text-center">
          <span className="inline-flex items-center rounded-full border border-[#2463EB]/20 bg-[#2463EB]/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#2463EB] dark:border-[#39C7F4]/25 dark:bg-[#39C7F4]/10 dark:text-[#39C7F4]">
            Get Started
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1E42] dark:text-white sm:text-4xl">
            Let&apos;s Make Your Workplace Safer.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Tell us about your operations and existing CCTV infrastructure. Our team can help
            assess the right monitoring setup.
          </p>
        </MotionReveal>

        <MotionReveal delay={80}>
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0B1E42] sm:p-8"
        >
          {/* Honeypot anti-spam field */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="hidden"
            aria-hidden="true"
          />

          {submitted && (
            <div className="flex items-center gap-2 rounded-xl border border-[#16A36A]/40 bg-[#16A36A]/10 px-4 py-3 text-sm text-[#16A36A]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Demo request submitted successfully. Our team will review your requirements shortly.</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[#E34C4C]/40 bg-[#E34C4C]/10 px-4 py-3 text-sm text-[#E34C4C]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Full Name *</label>
              <input
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-transparent px-3.5 py-2.5 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Company Name *</label>
              <input
                required
                minLength={2}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-transparent px-3.5 py-2.5 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Business Email *</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-transparent px-3.5 py-2.5 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-transparent px-3.5 py-2.5 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Industry</label>
              <select
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-[#07152F]"
              >
                <option>Manufacturing</option>
                <option>Warehousing &amp; Logistics</option>
                <option>Construction</option>
                <option>Industrial Plants</option>
                <option>Commercial Facilities</option>
                <option>Other</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Number of Sites</label>
                <input
                  value={sitesCount}
                  onChange={(e) => setSitesCount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm dark:border-slate-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Approx. Cameras</label>
                <input
                  value={camerasCount}
                  onChange={(e) => setCamerasCount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm dark:border-slate-700"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium">Modules of Interest</label>
            <div className="flex flex-wrap gap-2">
              {MODULE_OPTIONS.map((mod) => {
                const selected = modules.includes(mod);
                return (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => toggleModule(mod)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      selected
                        ? 'border-[#2463EB] bg-[#2463EB]/10 text-[#2463EB] dark:text-[#39C7F4]'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {mod}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Message *</label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share details about your CCTV/NVR setup and safety monitoring goals..."
              className="w-full rounded-xl border border-slate-200 bg-transparent p-3.5 text-sm dark:border-slate-700"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded"
            />
            <span>
              I agree to allow SBC and NOVYX Solutions to process this demo inquiry to evaluate
              CCTV compatibility and deployment options.
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#2463EB] py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            {loading ? 'Submitting Request...' : 'Request a Demo'}
          </button>
        </form>
        </MotionReveal>
      </div>
    </section>
  );
}
