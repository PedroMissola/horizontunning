import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { headers } from 'next/headers';
import Script from 'next/script';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { SkipLink } from '@/components/layout/SkipLink';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { ConsentAndAnalyticsProvider } from '@/components/analytics/ConsentAndAnalyticsProvider';
import { CONSENT_MODE_DEFAULT_SCRIPT, isPrivateRoute } from '@/lib/consent';
import { getSiteUrl } from '@/lib/utils';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: 'Horizon Tuning — Engenharia e Telemetria para Forza Horizon 6',
    template: '%s | Horizon Tuning',
  },
  description:
    'Plataforma pública de tunagem para Forza Horizon 6 com catálogo técnico, motor físico determinístico e garagem privada.',
  manifest: '/assets/favicon/site.webmanifest',
  icons: {
    icon: [
      { url: '/assets/favicon/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/assets/favicon/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/assets/favicon/favicon.ico' },
    ],
    apple: [{ url: '/assets/favicon/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    siteName: 'Horizon Tuning',
    locale: 'pt_BR',
    type: 'website',
  },
  twitter: {
    card: 'summary',
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const incomingHeaders = await headers();
  const pathname = incomingHeaders.get('x-ht-pathname') || '/';
  const privatePage = isPrivateRoute(pathname);

  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        {!privatePage ? (
          <Script id="consent-mode-v2" strategy="beforeInteractive">
            {CONSENT_MODE_DEFAULT_SCRIPT}
          </Script>
        ) : null}
      </head>
      <body className="flex min-h-dvh flex-col bg-background font-sans text-foreground antialiased">
        <ThemeProvider>
          <ConsentAndAnalyticsProvider>
            <SkipLink />
            <Navbar />
            <main id="main-content" tabIndex={-1} className="flex-1">
              {children}
            </main>
            <Footer />
          </ConsentAndAnalyticsProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
