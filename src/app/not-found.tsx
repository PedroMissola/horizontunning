import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
      <p className="font-mono text-sm font-semibold text-primary-accessible">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
        Página não encontrada
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        O endereço solicitado não existe ou foi movido.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Voltar ao início
        </Link>
        <Link
          href="/cars"
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-input-border bg-card px-5 text-sm font-medium text-foreground hover:bg-muted"
        >
          Explorar catálogo
        </Link>
      </div>
    </section>
  );
}
