export const CONSENT_STORAGE_KEY = 'ht_cookie_consent_v1';
export const CONSENT_VERSION = 1;
export const CONSENT_TTL_MS = 180 * 24 * 60 * 60 * 1000; // 180 dias

export interface ConsentState {
  version: number;
  essential: true;
  analytics: boolean;
  ads: boolean;
  updatedAt: number;
  expiresAt: number;
}

export const PRIVATE_ROUTE_PREFIXES = ['/login', '/workbench', '/garage', '/profile'] as const;

export function isPrivateRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const clean = pathname.split('?')[0].split('#')[0] || '/';
  return PRIVATE_ROUTE_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`),
  );
}

/**
 * Inicialização obrigatória antes do carregamento de qualquer tag do Google (Consent Mode v2).
 * Todos os sinais opcionais iniciam em 'denied'.
 */
export const CONSENT_MODE_DEFAULT_SCRIPT = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = window.gtag || gtag;
gtag('consent', 'default', {
  ad_storage: 'denied',
  analytics_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  functionality_storage: 'granted',
  security_storage: 'granted',
  wait_for_update: 500
});
`.trim();

export function readStoredConsent(): ConsentState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ConsentState>;
    if (
      !parsed ||
      parsed.version !== CONSENT_VERSION ||
      typeof parsed.analytics !== 'boolean' ||
      typeof parsed.ads !== 'boolean' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      window.localStorage.removeItem(CONSENT_STORAGE_KEY);
      return null;
    }
    if (Date.now() > parsed.expiresAt) {
      window.localStorage.removeItem(CONSENT_STORAGE_KEY);
      return null;
    }
    return {
      version: CONSENT_VERSION,
      essential: true,
      analytics: parsed.analytics,
      ads: parsed.ads,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

export function writeStoredConsent(prefs: { analytics: boolean; ads: boolean }): ConsentState {
  const now = Date.now();
  const state: ConsentState = {
    version: CONSENT_VERSION,
    essential: true,
    analytics: Boolean(prefs.analytics),
    ads: Boolean(prefs.ads),
    updatedAt: now,
    expiresAt: now + CONSENT_TTL_MS,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage indisponível (modo privado restrito)
    }
  }
  return state;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    adsbygoogle?: unknown[];
  }
}

export function pushConsentUpdate(prefs: { analytics: boolean; ads: boolean }): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  }
  window.gtag('consent', 'update', {
    analytics_storage: prefs.analytics ? 'granted' : 'denied',
    ad_storage: prefs.ads ? 'granted' : 'denied',
    ad_user_data: prefs.ads ? 'granted' : 'denied',
    ad_personalization: prefs.ads ? 'granted' : 'denied',
  });
}

function expireCookie(name: string): void {
  if (typeof document === 'undefined') return;
  const host = window.location.hostname;
  const parts = host.split('.');
  const domains = ['', host];
  if (parts.length >= 2) {
    domains.push(`.${parts.slice(-2).join('.')}`);
  }
  if (parts.length >= 3) {
    domains.push(`.${parts.slice(-3).join('.')}`);
  }

  for (const domain of domains) {
    const domainAttr = domain ? `; domain=${domain}` : '';
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainAttr}; SameSite=Lax`;
  }
}

export function clearTrackingCookies(options: { analytics?: boolean; ads?: boolean } = {}): void {
  if (typeof document === 'undefined') return;
  const clearAnalytics = options.analytics !== false;
  const clearAds = options.ads !== false;
  const names = document.cookie
    .split(';')
    .map((c) => c.trim().split('=')[0])
    .filter(Boolean);

  for (const name of names) {
    const isGa = name === '_ga' || name.startsWith('_ga_') || name === '_gid' || name.startsWith('_gat');
    const isAd =
      name.startsWith('_gcl_') ||
      name === '__gads' ||
      name === '__gpi' ||
      name === '__eoi' ||
      name === 'IDE';
    if ((clearAnalytics && isGa) || (clearAds && isAd)) {
      expireCookie(name);
    }
  }
}
