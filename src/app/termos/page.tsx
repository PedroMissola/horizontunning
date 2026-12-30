import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Termos de Uso',
  description:
    'Condições de uso da plataforma Horizon Tuning, catálogo técnico e motor de cálculo de setups.',
  alternates: {
    canonical: '/termos',
  },
};

export default function TermosPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6">
      <header className="space-y-2 border-b border-border pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Termos de Uso</h1>
        <p className="text-sm text-muted-foreground">Última atualização: dezembro de 2026.</p>
      </header>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-xl font-semibold text-foreground">1. Objeto da plataforma</h2>
        <p>
          O Horizon Tuning é uma ferramenta independente de referência, cálculo físico e organização
          de setups para Forza Horizon 6. Não somos afiliados à Microsoft, Xbox Game Studios ou
          Playground Games.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-xl font-semibold text-foreground">2. Conta e uso aceitável</h2>
        <p>
          Cada usuário é responsável por manter a confidencialidade de suas credenciais e pelos
          dados registrados em sua garagem privada. Tentativas de acesso indevido a contas de
          terceiros, automação abusiva ou contorno de limites de taxa resultarão em bloqueio.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-xl font-semibold text-foreground">3. Limitação de responsabilidade</h2>
        <p>
          Os parâmetros calculados pelo motor físico representam recomendações matemáticas baseadas
          nos dados fornecidos pelo usuário e no catálogo disponível. O desempenho real na pista
          depende também de estilo de pilotagem, upgrades e superfície.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-xl font-semibold text-foreground">4. Privacidade</h2>
        <p>
          O tratamento de dados e o uso de cookies seguem nossa{' '}
          <Link href="/privacidade" className="font-medium text-primary-accessible underline">
            Política de Privacidade
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
