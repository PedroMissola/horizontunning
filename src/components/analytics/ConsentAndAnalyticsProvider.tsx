'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import {
  clearTrackingCookies,
  isPrivateRoute,
  pushConsentUpdate,
  readStoredConsent,
  writeStoredConsent,
  type ConsentState,
} from '@/lib/consent';
import { CookieConsentBanner } from './CookieConsentBanner';

interface ConsentContextValue {
  consent: ConsentState | null;
  analyticsConsent: boolean;
  adsConsent: boolean;
  bannerOpen: boolean;
  preferencesOpen: boolean;
  isPrivate: boolean;
  openCookieManager: () => void;
  closePreferences: () => void;
  acceptAll: () => void;
  rejectOptional: () => void;
  savePreferences: (prefs: { analytics: boolean; ads: boolean }) => void;
}

const ConsentContext = createContext<ConsentContextValue | null>(null);

const GA_ID = (process.env.NEXT_PUBLIC_GA_ID || '').trim();
const ADSENSE_CLIENT = (process.env.NEXT_PUBLIC_ADSENSE_CLIENT || '').trim();

export function ConsentAndAnalyticsProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/';
  const isPrivate = isPrivateRoute(pathname);

  const [hydrated, setHydrated] = useState(false);
  const [consent, setConsent] = useState<ConsentState | null>(null);
  const [managerOpen, setManagerOpen] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  useEffect(() => {
    const stored = readStoredConsent();
    setConsent(stored);
    if (stored) {
      pushConsentUpdate({ analytics: stored.analytics, ads: stored.ads });
    }
    setHydrated(true);
  }, []);

  const applyConsent = useCallback((prefs: { analytics: boolean; ads: boolean }) => {
    const nextState = writeStoredConsent(prefs);
    setConsent(nextState);
    pushConsentUpdate(prefs);
    if (!prefs.analytics || !prefs.ads) {
      clearTrackingCookies({
        analytics: !prefs.analytics,
        ads: !prefs.ads,
      });
    }
    setManagerOpen(false);
    setPreferencesOpen(false);
  }, []);

  const acceptAll = useCallback(() => {
    applyConsent({ analytics: true, ads: true });
  }, [applyConsent]);

  const rejectOptional = useCallback(() => {
    applyConsent({ analytics: false, ads: false });
  }, [applyConsent]);

  const savePreferences = useCallback(
    (prefs: { analytics: boolean; ads: boolean }) => {
      applyConsent(prefs);
    },
    [applyConsent],
  );

  const openCookieManager = useCallback(() => {
    setManagerOpen(true);
    setPreferencesOpen(true);
  }, []);

  const closePreferences = useCallback(() => {
    setPreferencesOpen(false);
    if (consent) {
      setManagerOpen(false);
    }
  }, [consent]);

  const analyticsConsent = Boolean(consent?.analytics);
  const adsConsent = Boolean(consent?.ads);

  // Banner nunca aparece em /login nem rotas privadas; aparece se ainda não decidiu ou se clicou em "Gerenciar Cookies".
  const bannerOpen = hydrated && !isPrivate && (managerOpen || consent === null);

  // Zero scripts externos antes do aceite explícito e ZERO em rotas privadas.
  const shouldLoadGa = hydrated && !isPrivate && analyticsConsent && Boolean(GA_ID);
  const shouldLoadAdsense =
    hydrated && !isPrivate && adsConsent && Boolean(ADSENSE_CLIENT) && process.env.NODE_ENV === 'production';

  useEffect(() => {
    if (!shouldLoadGa || typeof window.gtag !== 'function') return;
    window.gtag('config', GA_ID, {
      page_path: pathname,
      anonymize_ip: true,
    });
  }, [shouldLoadGa, pathname]);

  const value = useMemo<ConsentContextValue>(
    () => ({
      consent,
      analyticsConsent,
      adsConsent,
      bannerOpen,
      preferencesOpen,
      isPrivate,
      openCookieManager,
      closePreferences,
      acceptAll,
      rejectOptional,
      savePreferences,
    }),
    [
      consent,
      analyticsConsent,
      adsConsent,
      bannerOpen,
      preferencesOpen,
      isPrivate,
      openCookieManager,
      closePreferences,
      acceptAll,
      rejectOptional,
      savePreferences,
    ],
  );

  return (
    <ConsentContext.Provider value={value}>
      {children}

      {shouldLoadGa ? (
        <>
          <Script
            id="ga4-loader"
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(GA_ID)},{anonymize_ip:true,send_page_view:true});`}
          </Script>
        </>
      ) : null}

      {shouldLoadAdsense ? (
        <Script
          id="adsense-loader"
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADSENSE_CLIENT)}`}
          crossOrigin="anonymous"
          strategy="afterInteractive"
        />
      ) : null}

      {bannerOpen ? <CookieConsentBanner /> : null}
    </ConsentContext.Provider>
  );
}

export function useConsent(): ConsentContextValue {
  const ctx = useContext(ConsentContext);
  if (!ctx) {
    throw new Error('useConsent deve ser usado dentro de ConsentAndAnalyticsProvider.');
  }
  return ctx;
}
