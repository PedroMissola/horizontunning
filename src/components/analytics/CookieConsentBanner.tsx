'use client';

import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { Cookie, ShieldCheck, X } from 'lucide-react';
import { useConsent } from './ConsentAndAnalyticsProvider';

export function CookieConsentBanner() {
  const {
    consent,
    preferencesOpen,
    openCookieManager,
    closePreferences,
    acceptAll,
    rejectOptional,
    savePreferences,
  } = useConsent();

  // Checkboxes opcionais SEMPRE iniciam em false quando ainda não há decisão salva
  const [analyticsChecked, setAnalyticsChecked] = useState<boolean>(Boolean(consent?.analytics));
  const [adsChecked, setAdsChecked] = useState<boolean>(Boolean(consent?.ads));

  const titleId = useId();
  const analyticsId = useId();
  const adsId = useId();

  useEffect(() => {
    setAnalyticsChecked(Boolean(consent?.analytics));
    setAdsChecked(Boolean(consent?.ads));
  }, [consent, preferencesOpen]);

  useEffect(() => {
    if (!preferencesOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && consent) {
        closePreferences();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preferencesOpen, consent, closePreferences]);

  return (
    <section
      aria-labelledby={titleId}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card text-card-foreground shadow-lg"
    >
      <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-1.5">
            <div className="flex items-center gap-2">
              <Cookie className="size-4 shrink-0 text-primary-accessible" aria-hidden="true" />
              <h2 id={titleId} className="text-sm font-semibold text-foreground">
                Privacidade e Cookies (LGPD)
              </h2>
              {preferencesOpen && consent ? (
                <button
                  type="button"
                  onClick={closePreferences}
                  aria-label="Fechar preferências de cookies"
                  className="ml-auto inline-flex min-h-8 min-w-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Usamos apenas cookies essenciais para autenticação e segurança. Estatísticas (GA4) e
              anúncios (AdSense) ficam bloqueados até você autorizar. Consulte nossa{' '}
              <Link
                href="/privacidade"
                className="font-medium text-primary-accessible underline underline-offset-4 hover:opacity-90"
              >
                Política de Privacidade
              </Link>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <button
              type="button"
              onClick={rejectOptional}
              className="inline-flex min-h-10 flex-1 items-center justify-center rounded-md border border-input-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted sm:flex-none"
            >
              Recusar opcionais
            </button>
            <button
              type="button"
              onClick={openCookieManager}
              aria-expanded={preferencesOpen}
              className="inline-flex min-h-10 flex-1 items-center justify-center rounded-md border border-input-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted sm:flex-none"
            >
              Personalizar
            </button>
            <button
              type="button"
              onClick={acceptAll}
              className="inline-flex min-h-10 flex-1 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 sm:flex-none"
            >
              Aceitar todos
            </button>
          </div>
        </div>

        {preferencesOpen ? (
          <div className="mt-4 border-t border-border pt-4">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-border bg-muted/60 p-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-success" aria-hidden="true" />
                  <span className="text-sm font-semibold text-foreground">Essenciais</span>
                  <span className="ml-auto text-xs font-medium text-muted-foreground">
                    Sempre ativos
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  Sessão de login, proteção anti-bot (Turnstile) e preferências de consentimento.
                </p>
              </div>

              <label
                htmlFor={analyticsId}
                className="flex cursor-pointer flex-col gap-1.5 rounded-lg border border-border bg-background p-3"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-foreground">Estatísticas (GA4)</span>
                  <input
                    id={analyticsId}
                    type="checkbox"
                    checked={analyticsChecked}
                    onChange={(e) => setAnalyticsChecked(e.target.checked)}
                    className="size-4 accent-primary"
                  />
                </span>
                <span className="text-xs leading-relaxed text-muted-foreground">
                  Medição anônima de audiência e desempenho das páginas públicas.
                </span>
              </label>

              <label
                htmlFor={adsId}
                className="flex cursor-pointer flex-col gap-1.5 rounded-lg border border-border bg-background p-3"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-foreground">
                    Publicidade (AdSense)
                  </span>
                  <input
                    id={adsId}
                    type="checkbox"
                    checked={adsChecked}
                    onChange={(e) => setAdsChecked(e.target.checked)}
                    className="size-4 accent-primary"
                  />
                </span>
                <span className="text-xs leading-relaxed text-muted-foreground">
                  Exibição de anúncios apenas nas páginas públicas para manter o serviço gratuito.
                </span>
              </label>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              {consent ? (
                <button
                  type="button"
                  onClick={closePreferences}
                  className="inline-flex min-h-10 items-center justify-center rounded-md border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
                >
                  Cancelar
                </button>
              ) : null}
              <button
                type="button"
                onClick={() =>
                  savePreferences({ analytics: analyticsChecked, ads: adsChecked })
                }
                className="inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Salvar preferências
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
