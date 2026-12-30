'use client';

import { useEffect, useState } from 'react';
import { useConsent } from './ConsentAndAnalyticsProvider';

export function CookiePreferencesInline() {
  const { consent, analyticsConsent, adsConsent, acceptAll, rejectOptional, savePreferences } =
    useConsent();
  const [analytics, setAnalytics] = useState(analyticsConsent);
  const [ads, setAds] = useState(adsConsent);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setAnalytics(analyticsConsent);
    setAds(adsConsent);
  }, [analyticsConsent, adsConsent]);

  const handleSave = () => {
    savePreferences({ analytics, ads });
    setSavedMsg('Preferências atualizadas e gravadas neste navegador.');
  };

  return (
    <div className="rounded-xl border border-border bg-card p-6 text-card-foreground">
      <h2 className="text-lg font-semibold text-foreground">Gerenciar suas preferências</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Status atual:{' '}
        <strong className="text-foreground">
          {consent ? 'Preferência registrada' : 'Aguardando escolha (tudo opcional bloqueado)'}
        </strong>
        .
      </p>

      <div className="mt-4 space-y-3">
        <div className="flex items-start justify-between gap-4 rounded-lg border border-border bg-muted/50 p-4">
          <div>
            <p className="text-sm font-semibold text-foreground">Cookies essenciais</p>
            <p className="text-xs text-muted-foreground">
              Necessários para login seguro, CSRF e armazenamento da sua escolha de privacidade.
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-medium text-foreground">
            Sempre ativo
          </span>
        </div>

        <label
          htmlFor="privacy-analytics"
          className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-border p-4"
        >
          <span>
            <span className="block text-sm font-semibold text-foreground">
              Estatísticas (Google Analytics 4)
            </span>
            <span className="block text-xs text-muted-foreground">
              Ajuda a medir quais fichas técnicas e guias são mais úteis.
            </span>
          </span>
          <input
            id="privacy-analytics"
            type="checkbox"
            checked={analytics}
            onChange={(e) => setAnalytics(e.target.checked)}
            className="mt-1 size-4 accent-primary"
          />
        </label>

        <label
          htmlFor="privacy-ads"
          className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-border p-4"
        >
          <span>
            <span className="block text-sm font-semibold text-foreground">
              Publicidade (Google AdSense)
            </span>
            <span className="block text-xs text-muted-foreground">
              Permite anúncios nas páginas públicas. Nunca exibimos anúncios em login ou garagem.
            </span>
          </span>
          <input
            id="privacy-ads"
            type="checkbox"
            checked={ads}
            onChange={(e) => setAds(e.target.checked)}
            className="mt-1 size-4 accent-primary"
          />
        </label>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            rejectOptional();
            setSavedMsg('Cookies opcionais recusados e removidos.');
          }}
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-input-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
        >
          Recusar opcionais
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-input-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
        >
          Salvar seleção
        </button>
        <button
          type="button"
          onClick={() => {
            acceptAll();
            setSavedMsg('Todos os cookies opcionais foram aceitos.');
          }}
          className="inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Aceitar todos
        </button>
      </div>

      {savedMsg ? (
        <p role="status" className="mt-3 text-sm font-medium text-success">
          {savedMsg}
        </p>
      ) : null}
    </div>
  );
}
