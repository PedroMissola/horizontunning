import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, ChevronRight, Gauge } from 'lucide-react';
import { AdSlot } from '@/components/analytics/AdSlot';
import { getCatalogCarBySlugServer } from '@/lib/catalog';
import { getSiteUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getCatalogCarBySlugServer(slug);
  if (!result) {
    return {
      title: 'Veículo não encontrado',
      robots: { index: false, follow: false },
    };
  }
  const car = result.data;
  const desc = `Ficha técnica de ${car.displayName}${car.classLetter ? ` (${car.classLetter} ${car.pi ?? ''})` : ''}: peso, tração, motor e limites de tunagem para Forza Horizon 6.`;

  return {
    title: `${car.displayName} — Ficha Técnica e Setup`,
    description: desc,
    alternates: {
      canonical: `/cars/${encodeURIComponent(car.slug)}`,
    },
    openGraph: {
      title: `${car.displayName} — Horizon Tuning`,
      description: desc,
      url: `/cars/${encodeURIComponent(car.slug)}`,
    },
  };
}

function formatNumber(val: number | string | boolean | null | undefined, suffix = ''): string {
  if (val === null || val === undefined || typeof val === 'boolean') return '—';
  const n = Number(val);
  if (!Number.isFinite(n)) return String(val);
  return `${Number.isInteger(n) ? n : n.toFixed(1)}${suffix}`;
}

export default async function CarDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getCatalogCarBySlugServer(slug);
  if (!result) {
    notFound();
  }

  const { data: car, meta } = result;
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/cars/${encodeURIComponent(car.slug)}`;

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: `${siteUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Catálogo', item: `${siteUrl}/cars` },
      { '@type': 'ListItem', position: 3, name: car.displayName, item: pageUrl },
    ],
  };

  const primarySpecs: Array<{ label: string; value: string }> = [
    { label: 'Classe / PI', value: car.classLetter ? `${car.classLetter} ${car.pi ?? ''}`.trim() : '—' },
    { label: 'Tração', value: car.drivetrain || '—' },
    { label: 'Ano', value: car.year ? String(car.year) : '—' },
    { label: 'Marca', value: car.make || '—' },
    { label: 'Peso', value: formatNumber(car.curbWeightKg, ' kg') },
    {
      label: 'Distribuição Dianteira',
      value:
        car.weightDistFront !== null && car.weightDistFront !== undefined
          ? `${(car.weightDistFront <= 1 ? car.weightDistFront * 100 : car.weightDistFront).toFixed(1)}%`
          : '—',
    },
    {
      label: 'Potência (motor base)',
      value: car.stockEngine
        ? `${car.stockEngine.kw} kW (${car.stockEngine.hp} HP)`
        : formatNumber(car.specs?.stockEnginePowerKw, ' kW'),
    },
    {
      label: 'Torque (motor base)',
      value: car.stockEngine
        ? `${car.stockEngine.torqueNm} Nm`
        : formatNumber(car.specs?.stockEngineTorqueNm, ' Nm'),
    },
  ];

  const tuningBounds = car.tuningBounds || null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />

      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <nav aria-label="Trilha de navegação" className="mb-6">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            <li>
              <Link href="/" className="hover:text-foreground">
                Início
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="size-3.5" />
            </li>
            <li>
              <Link href="/cars" className="hover:text-foreground">
                Catálogo
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="size-3.5" />
            </li>
            <li aria-current="page" className="font-medium text-foreground">
              {car.displayName}
            </li>
          </ol>
        </nav>

        <div className="flex flex-col gap-6 rounded-xl border border-border bg-card p-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {car.classLetter ? (
                <span className="rounded bg-primary/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-primary-accessible">
                  {car.classLetter} {car.pi ?? ''}
                </span>
              ) : null}
              <span className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                {meta.source}
              </span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              {car.displayName}
            </h1>
            <p className="text-sm text-muted-foreground">
              {car.carType || car.bucket || 'Dados técnicos consolidados para calibração no motor Horizon Tuning.'}
            </p>
          </div>

          <Link
            href={`/workbench?car=${encodeURIComponent(car.slug)}`}
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Gauge className="size-4" aria-hidden="true" />
            <span>Abrir na Bancada</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <section className="mt-8">
          <h2 className="text-xl font-semibold text-foreground">Especificações principais</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {primarySpecs.map((spec) => (
              <div key={spec.label} className="rounded-lg border border-border bg-card p-4">
                <dt className="text-xs text-muted-foreground">{spec.label}</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-foreground">
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {car.stockEngine ? (
          <section className="mt-8 rounded-xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold text-foreground">Motor de origem</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              <strong className="text-foreground">{car.stockEngine.nome}</strong> •{' '}
              {car.stockEngine.dispL}L {car.stockEngine.layout} ({car.stockEngine.cil} cilindros,{' '}
              {car.stockEngine.asp}) • {car.stockEngine.kw} kW / {car.stockEngine.torqueNm} Nm
            </p>
          </section>
        ) : car.specs?.stockEngineName || car.specs?.enginePosition || car.specs?.displacementL ? (
          <section className="mt-8 rounded-xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold text-foreground">Motor e layout</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {[
                car.specs?.stockEngineName || null,
                car.specs?.displacementL ? `${car.specs.displacementL}L` : null,
                car.specs?.enginePosition ? `Motor ${car.specs.enginePosition}` : null,
                car.specs?.redlineRpm ? `Redline ${car.specs.redlineRpm} rpm` : null,
              ]
                .filter(Boolean)
                .join(' • ')}
            </p>
          </section>
        ) : null}

        {car.swaps && car.swaps.length > 0 ? (
          <section className="mt-8">
            <h2 className="text-xl font-semibold text-foreground">Swaps de motor compatíveis</h2>
            <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full text-left text-sm">
                <caption className="visually-hidden">
                  Motores disponíveis para swap em {car.displayName}
                </caption>
                <thead className="border-b border-border bg-muted/60 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Motor</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Aspiração</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Potência</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Torque</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {car.swaps.map((swap) => (
                    <tr key={swap.id}>
                      <td className="px-4 py-3 font-medium text-foreground">{swap.nome}</td>
                      <td className="px-4 py-3 text-muted-foreground">{swap.asp}</td>
                      <td className="px-4 py-3 font-mono text-foreground">
                        {swap.kw} kW ({swap.hp} HP)
                      </td>
                      <td className="px-4 py-3 font-mono text-foreground">{swap.torqueNm} Nm</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {tuningBounds ? (
          <section className="mt-8">
            <h2 className="text-xl font-semibold text-foreground">Limites de tunagem (data2)</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-lg border border-border bg-card p-4">
                <dt className="text-xs text-muted-foreground">Molas Dianteira (N/mm)</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
                  {formatNumber(tuningBounds.spring_front_min_nmm)} —{' '}
                  {formatNumber(tuningBounds.spring_front_max_nmm)}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-card p-4">
                <dt className="text-xs text-muted-foreground">Molas Traseira (N/mm)</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
                  {formatNumber(tuningBounds.spring_rear_min_nmm)} —{' '}
                  {formatNumber(tuningBounds.spring_rear_max_nmm)}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-card p-4">
                <dt className="text-xs text-muted-foreground">Altura Dianteira (mm)</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
                  {formatNumber(tuningBounds.ride_height_front_min_mm)} —{' '}
                  {formatNumber(tuningBounds.ride_height_front_max_mm)}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-card p-4">
                <dt className="text-xs text-muted-foreground">Altura Traseira (mm)</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
                  {formatNumber(tuningBounds.ride_height_rear_min_mm)} —{' '}
                  {formatNumber(tuningBounds.ride_height_rear_max_mm)}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-card p-4">
                <dt className="text-xs text-muted-foreground">ARB Diant / Tras</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
                  {formatNumber(tuningBounds.arb_front_min)}–{formatNumber(tuningBounds.arb_front_max)} /{' '}
                  {formatNumber(tuningBounds.arb_rear_min)}–{formatNumber(tuningBounds.arb_rear_max)}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-card p-4">
                <dt className="text-xs text-muted-foreground">Aero Máx Diant / Tras (kg)</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
                  {formatNumber(tuningBounds.aero_front_max_kg)} /{' '}
                  {formatNumber(tuningBounds.aero_rear_max_kg)}
                </dd>
              </div>
            </dl>
          </section>
        ) : null}

        <div className="mt-10">
          <AdSlot slot="car-detail-bottom" format="rectangle" />
        </div>
      </div>
    </>
  );
}
