import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { AdSlot } from '@/components/analytics/AdSlot';
import { listCatalogCarsServer } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Catálogo de Carros Forza Horizon 6',
  description:
    'Consulte a biblioteca pública de carros para Forza Horizon 6 com filtros por marca, tração, classe PI e acesso direto à bancada de tunagem.',
  alternates: {
    canonical: '/cars',
  },
  openGraph: {
    title: 'Catálogo de Carros Forza Horizon 6 | Horizon Tuning',
    description:
      'Explore fichas técnicas, classes PI e configurações base de veículos do catálogo Forza Horizon 6.',
    url: '/cars',
  },
};

const CLASSES = ['D', 'C', 'B', 'A', 'S1', 'S2', 'R', 'X'];
const DRIVETRAINS = ['AWD', 'RWD', 'FWD'];

function buildCarsUrl(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && String(v).trim() !== '') {
      sp.set(k, String(v));
    }
  });
  const qs = sp.toString();
  return qs ? `/cars?${qs}` : '/cars';
}

export default async function CarsCatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (key: string) => {
    const v = sp[key];
    return Array.isArray(v) ? v[0] || '' : v || '';
  };

  const q = pick('q').trim().slice(0, 100);
  const make = pick('make').trim().slice(0, 80);
  const drivetrainRaw = pick('drivetrain').trim().toUpperCase();
  const drivetrain = DRIVETRAINS.includes(drivetrainRaw) ? drivetrainRaw : '';
  const classRaw = pick('class').trim().toUpperCase();
  const carClass = CLASSES.includes(classRaw) ? classRaw : '';
  const pageRaw = Number.parseInt(pick('page'), 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;

  const result = await listCatalogCarsServer({
    page,
    limit: 24,
    q: q || undefined,
    make: make || undefined,
    drivetrain: drivetrain || undefined,
    class: carClass || undefined,
  });

  const { data: cars, pagination, meta } = result;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Catálogo de Carros
        </h1>
        <p className="text-sm text-muted-foreground">
          {pagination.total} veículo(s) encontrado(s) • Página {pagination.page} de{' '}
          {pagination.totalPages} • Fonte:{' '}
          <span className="font-mono text-xs text-foreground">{meta.source}</span>
        </p>
      </div>

      <form
        action="/cars"
        method="get"
        className="mt-6 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="sm:col-span-2 lg:col-span-2">
          <label htmlFor="filter-q" className="mb-1 block text-xs font-medium text-foreground">
            Modelo ou palavra-chave
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="filter-q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Ex.: RS 3, Porsche, Giulia"
              className="min-h-10 w-full rounded-md border border-input-border bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-make" className="mb-1 block text-xs font-medium text-foreground">
            Marca
          </label>
          <input
            id="filter-make"
            name="make"
            type="text"
            defaultValue={make}
            placeholder="Ex.: Audi"
            className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="filter-drivetrain"
              className="mb-1 block text-xs font-medium text-foreground"
            >
              Tração
            </label>
            <select
              id="filter-drivetrain"
              name="drivetrain"
              defaultValue={drivetrain}
              className="min-h-10 w-full rounded-md border border-input-border bg-background px-2 text-sm text-foreground"
            >
              <option value="">Todas</option>
              {DRIVETRAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="filter-class"
              className="mb-1 block text-xs font-medium text-foreground"
            >
              Classe
            </label>
            <select
              id="filter-class"
              name="class"
              defaultValue={carClass}
              className="min-h-10 w-full rounded-md border border-input-border bg-background px-2 text-sm text-foreground"
            >
              <option value="">Todas</option>
              {CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Filtrar
          </button>
          {q || make || drivetrain || carClass ? (
            <Link
              href="/cars"
              className="inline-flex min-h-10 items-center justify-center rounded-md border border-input-border bg-background px-3 text-sm font-medium text-foreground hover:bg-muted"
            >
              Limpar
            </Link>
          ) : null}
        </div>
      </form>

      <div className="mt-6">
        <AdSlot slot="cars-in-content" format="horizontal" />
      </div>

      {cars.length > 0 ? (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cars.map((car) => (
            <li key={car.slug} className="flex">
              <Link
                href={`/cars/${encodeURIComponent(car.slug)}`}
                className="flex w-full flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors hover:border-input-border hover:bg-muted/40"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      {car.make || 'Fabricante'} {car.year ? `• ${car.year}` : ''}
                    </span>
                    {car.classLetter ? (
                      <span className="shrink-0 rounded bg-primary/15 px-2 py-0.5 font-mono text-xs font-semibold text-primary-accessible">
                        {car.classLetter} {car.pi ?? ''}
                      </span>
                    ) : null}
                  </div>
                  <h2 className="mt-2 text-base font-semibold text-foreground">
                    {car.displayName}
                  </h2>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Categoria / Tração</dt>
                    <dd className="font-medium text-foreground">
                      {car.drivetrain || car.carType || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Física completa</dt>
                    <dd className="font-medium text-foreground">
                      {car.hasFullPhysics ? 'Disponível' : 'Base catálogo'}
                    </dd>
                  </div>
                </dl>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8 rounded-xl border border-border bg-card p-10 text-center">
          <p className="text-base font-semibold text-foreground">
            Nenhum carro corresponde aos filtros aplicados.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Tente remover um dos filtros ou pesquisar por outro modelo.
          </p>
          <Link
            href="/cars"
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Ver todos os carros
          </Link>
        </div>
      )}

      {pagination.totalPages > 1 ? (
        <nav
          aria-label="Paginação do catálogo"
          className="mt-8 flex items-center justify-center gap-3"
        >
          {pagination.page > 1 ? (
            <Link
              href={buildCarsUrl({ q, make, drivetrain, class: carClass, page: pagination.page - 1 })}
              className="inline-flex min-h-10 items-center gap-1 rounded-md border border-input-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              <span>Anterior</span>
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex min-h-10 items-center gap-1 rounded-md border border-border bg-muted/40 px-4 text-sm font-medium text-muted-foreground"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              <span>Anterior</span>
            </span>
          )}

          <span className="font-mono text-sm text-foreground">
            {pagination.page} / {pagination.totalPages}
          </span>

          {pagination.page < pagination.totalPages ? (
            <Link
              href={buildCarsUrl({ q, make, drivetrain, class: carClass, page: pagination.page + 1 })}
              className="inline-flex min-h-10 items-center gap-1 rounded-md border border-input-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
            >
              <span>Próxima</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex min-h-10 items-center gap-1 rounded-md border border-border bg-muted/40 px-4 text-sm font-medium text-muted-foreground"
            >
              <span>Próxima</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </span>
          )}
        </nav>
      ) : null}
    </div>
  );
}
