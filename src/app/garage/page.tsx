import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Shield, Warehouse } from 'lucide-react';
import { getServerSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Minha Garagem',
  robots: { index: false, follow: false },
};

export default async function GaragePage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login?redirect=%2Fgarage');
  }

  const { user } = session;

  return (
    <section className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight text-foreground">
            <Warehouse className="size-7 text-primary-accessible" aria-hidden="true" />
            <span>Garagem Privada</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Dados isolados para <strong className="text-foreground">{user.name}</strong> (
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

      <div className="rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold text-foreground">
          CRUD privado pronto na API (/api/v1/garage/*)
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Os endpoints multi-tenant já estão ativos e isolados por <code>user_id</code>. A
          interface completa de gerenciamento de veículos e setups será entregue na Onda 3.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href="/workbench"
            className="inline-flex min-h-10 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Abrir Bancada
          </Link>
          <Link
            href="/profile"
            className="inline-flex min-h-10 items-center rounded-md border border-input-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            Ver Perfil
          </Link>
        </div>
      </div>
    </section>
  );
}
