import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Shield, User } from 'lucide-react';
import { getServerSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Perfil da Conta',
  robots: { index: false, follow: false },
};

export default async function ProfilePage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login?redirect=%2Fprofile');
  }

  const { user } = session;

  return (
    <section className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight text-foreground">
          <User className="size-7 text-primary-accessible" aria-hidden="true" />
          <span>Perfil</span>
        </h1>
        {user.role === 'admin' ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
            <Shield className="size-3.5" aria-hidden="true" />
            Admin
          </span>
        ) : null}
      </div>

      <dl className="grid gap-4 rounded-xl border border-border bg-card p-6 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Nome</dt>
          <dd className="mt-1 text-sm font-semibold text-foreground">{user.name}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Username</dt>
          <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
            {user.displayUsername || user.username || '—'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">E-mail</dt>
          <dd className="mt-1 text-sm font-semibold text-foreground">{user.email}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Papel (RBAC)</dt>
          <dd className="mt-1 font-mono text-sm font-semibold text-foreground">{user.role}</dd>
        </div>
      </dl>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/workbench"
          className="inline-flex min-h-10 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Ir para Bancada
        </Link>
        <Link
          href="/garage"
          className="inline-flex min-h-10 items-center rounded-md border border-input-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted"
        >
          Ir para Garagem
        </Link>
      </div>
    </section>
  );
}
