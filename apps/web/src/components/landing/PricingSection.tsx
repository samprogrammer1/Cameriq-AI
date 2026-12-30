'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { MotionReveal } from '@/components/landing/MotionReveal';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export interface PublicPlan {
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
  features: string[];
  isPopular: boolean;
}

export function PricingSection({ onSelectPlan }: { onSelectPlan: (planCode: string) => void }) {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['public-plans'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/billing/plans`);
      if (!res.ok) return [];
      return res.json() as Promise<PublicPlan[]>;
    },
  });

  return (
    <section id="pricing" className="relative bg-white py-20 dark:bg-[#0B1E42]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <MotionReveal className="mx-auto mb-10 max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-[#2463EB]/20 bg-[#2463EB]/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#2463EB] dark:border-[#39C7F4]/25 dark:bg-[#39C7F4]/10 dark:text-[#39C7F4]">
            Packages &amp; Capacity
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1E42] dark:text-white sm:text-4xl">
            Flexible Monitoring for Every Operation
          </h2>
          <div className="mt-5 inline-flex rounded-xl border border-slate-200 bg-[#F5F8FC] p-1 dark:border-white/15 dark:bg-[#07152F]">
            <button
              type="button"
              onClick={() => setCycle('monthly')}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                cycle === 'monthly'
                  ? 'bg-[#2463EB] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                cycle === 'yearly'
                  ? 'bg-[#2463EB] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Yearly
            </button>
          </div>
        </MotionReveal>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-[#F5F8FC] dark:border-white/10 dark:bg-[#07152F]"
              />
            ))}
          </div>
        ) : plans.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-8 text-center text-sm text-slate-600 dark:border-white/10 dark:bg-[#07152F] dark:text-slate-300">
            Packages are configured per deployment. Request a demo below for tailored capacity and
            module pricing.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {plans.map((plan, idx) => {
              const isEnterprise = plan.code.toLowerCase().includes('enterprise');
              const price = cycle === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice;
              const curr = plan.currency === 'INR' ? '₹' : '$';
              return (
                <MotionReveal key={plan.id} delay={idx * 70} className="h-full">
                  <div
                    className={`enterprise-card flex h-full flex-col rounded-2xl border p-7 ${
                      plan.isPopular
                        ? 'border-[#2463EB] bg-[#F5F8FC] shadow-lg dark:border-[#39C7F4]/60 dark:bg-[#07152F]'
                        : 'border-slate-200/90 bg-white hover:border-[#2463EB]/45 hover:shadow-md dark:border-white/10 dark:bg-[#07152F]/70 dark:hover:border-[#39C7F4]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-[#0B1E42] dark:text-white">
                        {plan.name}
                      </h3>
                      {plan.isPopular && (
                        <span className="rounded-full bg-[#2463EB] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                          Recommended
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {plan.tagline}
                    </p>

                    <p className="mt-5 text-3xl font-bold text-[#0B1E42] dark:text-white">
                      {isEnterprise || price === 0 ? (
                        <span className="text-2xl">Custom Quote</span>
                      ) : (
                        <>
                          {curr}
                          {price.toLocaleString()}
                          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                            /{cycle === 'monthly' ? 'mo' : 'yr'}
                          </span>
                        </>
                      )}
                    </p>

                    <ul className="mt-5 flex-1 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 shrink-0 text-[#16A36A]" />
                        Up to {plan.maxCameras} cameras · {plan.maxUsers} team users
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 shrink-0 text-[#16A36A]" />
                        Up to {plan.maxAiModelsPerCam} AI modules per camera
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 shrink-0 text-[#16A36A]" />
                        {plan.storageGbLimit} GB evidence storage · CSV/PDF reports
                      </li>
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#2463EB] dark:text-[#39C7F4]" />
                          {f}
                        </li>
                      ))}
                    </ul>

                    <a
                      href="#demo-request"
                      onClick={() => onSelectPlan(plan.code)}
                      className="mt-6 block w-full rounded-xl bg-[#2463EB] py-2.5 text-center text-sm font-semibold text-white shadow-sm transition hover:bg-[#1D4ED8]"
                    >
                      {isEnterprise ? 'Request a Quote' : 'Request a Demo'}
                    </a>
                  </div>
                </MotionReveal>
              );
            })}
          </div>
        )}

        <MotionReveal delay={160}>
          <div className="mt-8 rounded-xl border border-slate-200/90 bg-[#F5F8FC] p-4 text-center text-xs text-slate-600 dark:border-white/10 dark:bg-[#07152F] dark:text-slate-400">
            Taxes may apply. Final pricing depends on deployment requirements. Camera compatibility
            must be assessed prior to onboarding, and model performance depends on camera conditions
            and deployment environment.
          </div>
        </MotionReveal>
      </div>
    </section>
  );
}
