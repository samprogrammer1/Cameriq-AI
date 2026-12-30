import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-outfit',
});

export const metadata: Metadata = {
  title: 'SBC × NOVYX | AI-Powered CCTV Safety Monitoring',
  description:
    'Monitor industrial safety using AI-powered CCTV analytics. Explore fire, smoke, helmet, zone obstruction and fire extinguisher visibility monitoring.',
  openGraph: {
    title: 'SBC × NOVYX | AI-Powered CCTV Safety Monitoring',
    description:
      'Monitor industrial safety using AI-powered CCTV analytics. Explore fire, smoke, helmet, zone obstruction and fire extinguisher visibility monitoring.',
    images: ['/images/hero-dashboard.png'],
  },
};

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var raw = localStorage.getItem('cameriq-auth');
    var theme = null;
    if (raw) {
      var parsed = JSON.parse(raw);
      theme = parsed && parsed.state && parsed.state.theme;
    }
    if (!theme) {
      theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
