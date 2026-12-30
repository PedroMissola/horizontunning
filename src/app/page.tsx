import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Calculator, Database, Search, ShieldCheck } from 'lucide-react';
import { AdSlot } from '@/components/analytics/AdSlot';
import { listCatalogCarsServer } from '@/lib/catalog';
import { getSiteUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: {
    absolute: 'Horizon Tuning — Engenharia e Telemetria para Forza Horizon 6',
  },
  description:
    'Pesquise fichas técnicas do catálogo Forza Horizon 6, calibre setups com motor físico determinístico e salve tudo na sua garagem privada.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Horizon Tuning — Engenharia e Telemetria para Forza Horizon 6',
    description:
      'Catálogo público de veículos, motor físico determinístico e garagem privada com segurança por conta.',
    url: '/',
  },
};

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export default async function HomePage() {
  const siteUrl = getSiteUrl();
  let featuredCars = [] as Awaited<ReturnType<typeof listCatalogCarsServer>>['data'];
  let catalogSource: 'pg_core' | 'fallback_static' = 'fallback_static';
  let catalogTotal = 0;

  try {
    const res = await listCatalogCarsServer({ page: 1, limit: 6 });
    featuredCars = res.data;
    catalogSource = res.meta.source;
    catalogTotal = res.pagination.total;
  } catch {
    featuredCars = [];
  }

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${siteUrl}/#website`,
    url: `${siteUrl}/`,
    name: 'Horizon Tuning',
    inLanguage: 'pt-BR',
    potentialAction: {
      '@type': 'SearchAction',
      target: `${siteUrl}/cars?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd) }}
      />

      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="max-w-3xl space-y-6">
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
              Engenharia de setups e telemetria para Forza Horizon 6
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
              Explore fichas técnicas públicas, calcule pressões, molas, barras estabilizadoras,
              amortecedores, aerodinâmica e diferenciais com nosso motor físico determinístico e
              mantenha sua garagem privada protegida.
            </p>

            <form
              action="/cars"
              method="get"
              className="flex flex-col gap-3 pt-2 sm:flex-row"
            >
              <label htmlFor="home-search" className="visually-hidden">
                Buscar veículo no catálogo
              </label>
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  id="home-search"
                  name="q"
                  type="search"
                  enterKeyHint="search"
                  placeholder="Buscar por modelo ou marca (ex.: Audi RS 3, Porsche, Skyline)"
                  className="min-h-12 w-full rounded-lg border border-input-border bg-background pr-4 pl-10 text-sm text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <span>Buscar carros</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/login?modo=cadastro"
                className="inline-flex min-h-11 items-center justify-center rounded-md border border-input-border bg-background px-5 text-sm font-medium text-foreground hover:bg-muted"
              >
                Criar conta gratuita
              </Link>
              <Link
                href="/workbench"
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md px-4 text-sm font-semibold text-primary-accessible hover:underline"
              >
                <span>Abrir a bancada</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          Motor determinístico construído sobre física real
        </h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          <article className="rounded-xl border border-border bg-card p-6">
            <Calculator className="size-5 text-primary-accessible" aria-hidden="true" />
            <h3 className="mt-4 text-base font-semibold text-foreground">
              Cálculo Físico Reprodutível
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Frequência natural de suspensão, motion ratio, carga aerodinâmica a velocidade máxima,
              transferência de frenagem e razão de amortecimento calculados no servidor.
            </p>
          </article>

          <article className="rounded-xl border border-border bg-card p-6">
            <Database className="size-5 text-primary-accessible" aria-hidden="true" />
            <h3 className="mt-4 text-base font-semibold text-foreground">
              Catálogo Técnico Indexável
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {catalogTotal > 0
                ? `${catalogTotal} veículos disponíveis`
                : 'Biblioteca pública de veículos'}{' '}
              com classes PI, motores e limites operacionais (fonte atual:{' '}
              <span className="font-mono text-xs text-foreground">{catalogSource}</span>).
            </p>
          </article>

          <article className="rounded-xl border border-border bg-card p-6">
            <ShieldCheck className="size-5 text-primary-accessible" aria-hidden="true" />
            <h3 className="mt-4 text-base font-semibold text-foreground">
              Garagem Privada e LGPD
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Autenticação via e-mail verificado e Cloudflare Turnstile, isolamento estrito por
              conta no PostgreSQL e bloqueio total de cookies opcionais antes do seu aceite.
            </p>
          </article>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <AdSlot slot="home-below-fold" format="horizontal" />
      </div>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              Veículos em destaque
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Abra qualquer ficha técnica para inspecionar dados base e enviar para a bancada.
            </p>
          </div>
          <Link
            href="/cars"
            className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary-accessible hover:underline"
          >
            <span>Ver catálogo completo</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {featuredCars.length > 0 ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredCars.map((car) => (
              <li key={car.slug} className="flex">
                <Link
                  href={`/cars/${encodeURIComponent(car.slug)}`}
                  className="flex w-full flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors hover:border-input-border hover:bg-muted/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-xs font-medium text-muted-foreground">
                        {car.make || 'Montadora'} {car.year ? `• ${car.year}` : ''}
                      </span>
                      {car.classLetter ? (
                        <span className="rounded bg-primary/15 px-2 py-0.5 font-mono text-xs font-semibold text-primary-accessible">
                          {car.classLetter} {car.pi ?? ''}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-foreground">
                      {car.displayName}
                    </h3>
                  </div>

                  <p className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{car.drivetrain || car.carType || 'Ver especificações'}</span>
                    <span className="font-semibold text-primary-accessible">Ficha técnica →</span>
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
            Nenhum veículo disponível no momento.
          </p>
        )}
      </section>
    </>
  );
}
