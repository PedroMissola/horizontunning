'use client';

import Link from 'next/link';
import { Cookie } from 'lucide-react';
import { useConsent } from '@/components/analytics/ConsentAndAnalyticsProvider';

export function Footer() {
  const { openCookieManager, isPrivate } = useConsent();

  return (
    <footer className="border-t border-border bg-card text-card-foreground">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">Horizon Tuning</p>
          <p className="text-xs text-muted-foreground">
            Engenharia, telemetria e banco técnico para setups de Forza Horizon 6.
          </p>
        </div>

        <nav aria-label="Rodapé" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <Link href="/cars" className="text-muted-foreground hover:text-foreground">
            Catálogo
          </Link>
          <Link href="/workbench" className="text-muted-foreground hover:text-foreground">
            Bancada
          </Link>
          <Link href="/privacidade" className="text-muted-foreground hover:text-foreground">
            Privacidade
          </Link>
          <Link href="/termos" className="text-muted-foreground hover:text-foreground">
            Termos de Uso
          </Link>
          {!isPrivate ? (
            <button
              type="button"
              onClick={openCookieManager}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
            >
              <Cookie className="size-3.5 text-primary-accessible" aria-hidden="true" />
              <span>Gerenciar Cookies</span>
            </button>
          ) : null}
        </nav>
      </div>
    </footer>
  );
}
