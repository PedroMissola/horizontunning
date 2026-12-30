import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthForm } from '@/components/auth/AuthForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Entrar',
  description: 'Acesse sua conta ou crie um cadastro gratuito no Horizon Tuning.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function LoginPage() {
  return (
    <section className="mx-auto flex min-h-[calc(100dvh-10rem)] max-w-6xl flex-col items-center justify-center px-4 py-12 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Acesse o Horizon Tuning
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Autenticação própria via e-mail verificado e Cloudflare Turnstile.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-[360px] w-full max-w-md rounded-xl border border-border bg-card p-6" />
        }
      >
        <AuthForm />
      </Suspense>
    </section>
  );
}
