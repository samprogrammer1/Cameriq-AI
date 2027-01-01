'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { AuthTokensResponse } from '@cameriq/shared-types';
import { PartnerLogosStrip } from '@/components/branding/PartnerBranding';
import { BRANDING } from '@/config/branding';
import { apiFetch, ApiError } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('reason') === 'expired') {
        setServerError('Your plan is expired or account is suspended. Please contact support.');
      }
    }
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginForm) => {
    setServerError(null);
    try {
      const data = await apiFetch<AuthTokensResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setAuth(data);
      router.push('/dashboard');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to sign in');
    }
  };

  return (
    <section className="flex min-h-screen items-center justify-center bg-[#F4F7FF] px-4 py-14 dark:bg-[#090E34]">
      <div className="relative mx-auto w-full max-w-[525px] overflow-hidden rounded-lg bg-white px-8 py-14 text-center shadow-[0px_0px_40px_0px_rgba(0,0,0,0.06)] dark:bg-[#1F2A37] sm:px-12 md:px-[60px]">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-block">
            <PartnerLogosStrip showRoles />
          </Link>
          <p className="mt-4 text-sm font-semibold text-[#111928] dark:text-white">
            {BRANDING.customerTitle}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {BRANDING.productSubtitle}
          </p>
        </div>

        {serverError && (
          <div className="mb-5 rounded-md border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-left text-sm text-red-500">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="text-left">
          <div className="mb-[22px]">
            <input
              type="email"
              placeholder="Work Email"
              {...register('email')}
              className="w-full rounded-md border border-slate-200 bg-transparent px-5 py-3 text-base text-[#111928] outline-none transition placeholder:text-slate-400 focus:border-[#3758F9] dark:border-slate-600 dark:text-white dark:focus:border-[#3758F9]"
            />
            {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
          </div>

          <div className="mb-[22px]">
            <input
              type="password"
              placeholder="Password"
              {...register('password')}
              className="w-full rounded-md border border-slate-200 bg-transparent px-5 py-3 text-base text-[#111928] outline-none transition placeholder:text-slate-400 focus:border-[#3758F9] dark:border-slate-600 dark:text-white dark:focus:border-[#3758F9]"
            />
            {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>}
          </div>

          <div className="mb-8">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full cursor-pointer items-center justify-center rounded-md border border-[#3758F9] bg-[#3758F9] px-5 py-3 text-base font-medium text-white transition duration-300 ease-in-out hover:bg-[#3758F9]/90 disabled:opacity-50"
            >
              {isSubmitting ? 'Signing In...' : 'Sign In'}
            </button>
          </div>
        </form>

        <div className="space-y-2 text-center text-sm text-slate-500 dark:text-slate-400">
          <div>
            <Link href="/#packages" className="text-[#3758F9] hover:underline">
              View Packages &amp; Pricing
            </Link>
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-500">{BRANDING.footerText}</p>
        </div>
      </div>
    </section>
  );
}
