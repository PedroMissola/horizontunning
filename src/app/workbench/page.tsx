import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Gauge, Shield, Warehouse } from 'lucide-react';
import { getServerSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Bancada de Tunagem',
  robots: { index: false, follow: false },
};

export default async function WorkbenchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const carSlugRaw = sp.car;
  const carSlug = Array.isArray(carSlugRaw) ? carSlugRaw[0] : carSlugRaw;

  const session = await getServerSession();
  if (!session) {
    const nextUrl = carSlug
      ? `/workbench?car=${encodeURIComponent(carSlug)}`
      : '/workbench';
    redirect(`/login?redirect=${encodeURIComponent(nextUrl)}`);
  }

  const { user } = session;

  return (
    <section className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight text-foreground">
            <Gauge className="size-7 text-primary-accessible" aria-hidden="true" />
            <span>Bancada de Tunagem</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Sessão autenticada de <strong className="text-foreground">{user.name}</strong> (
            <span className="font-mono">{user.username || user.email}</span>)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-md border border-border bg-card px-3 py-1 font-mono text-xs text-foreground">
            role: {user.role}
          </span>
          {user.role === 'admin' ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
              <Shield className="size-3.5" aria-hidden="true" />
              Admin
            </span>
          ) : null}
        </div>
      </div>

      {carSlug ? (
        <div className="rounded-lg border border-border bg-card p-4 text-sm text-foreground">
          Veículo pré-selecionado do catálogo:{' '}
          <Link
            href={`/cars/${encodeURIComponent(carSlug)}`}
            className="font-mono font-semibold text-primary-accessible underline"
          >
            {carSlug}
          </Link>
        </div>
      ) : null}

      <div className="rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold text-foreground">
          Área protegida pronta para a Onda 3
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Na Onda 3 esta casca autenticada receberá o motor interativo completo, gráficos de
          telemetria em tempo real e o painel IA exclusivo para administradores.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href="/garage"
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-input-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            <Warehouse className="size-4" aria-hidden="true" />
            <span>Ir para Garagem</span>
          </Link>
          <Link
            href="/profile"
            className="inline-flex min-h-10 items-center rounded-md border border-input-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            Ver Perfil
          </Link>
          <Link
            href="/cars"
            className="inline-flex min-h-10 items-center rounded-md px-3 text-sm font-medium text-primary-accessible hover:underline"
          >
            Voltar ao Catálogo
          </Link>
        </div>
      </div>
    </section>
  );
}
