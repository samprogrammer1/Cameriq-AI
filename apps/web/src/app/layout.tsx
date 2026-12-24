import type { Metadata } from 'next';
import { Outfit } from 'next/font/google';
import { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import './globals.css';

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-outfit',
});

export const metadata: Metadata = {
  title: 'Cameriq AI — Universal AI Video Intelligence Platform',
  description: 'Enterprise CCTV, Computer Vision, and Operational Intelligence Platform',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`dark ${outfit.variable}`} suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
