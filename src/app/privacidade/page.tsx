import type { Metadata } from 'next';
import Link from 'next/link';
import { CookiePreferencesInline } from '@/components/analytics/CookiePreferencesInline';

export const metadata: Metadata = {
  title: 'Política de Privacidade',
  description:
    'Como o Horizon Tuning trata dados pessoais, cookies essenciais, Google Analytics 4 e Google AdSense conforme a LGPD.',
  alternates: {
    canonical: '/privacidade',
  },
};

export default function PrivacidadePage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6">
      <header className="space-y-2 border-b border-border pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Política de Privacidade (LGPD)
        </h1>
        <p className="text-sm text-muted-foreground">
          Última atualização: dezembro de 2026.
        </p>
      </header>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-xl font-semibold text-foreground">1. Dados coletados</h2>
        <p>
          Ao criar uma conta no Horizon Tuning, coletamos apenas o necessário para autenticação e
          funcionamento da garagem privada: nome, username público, endereço de e-mail verificado,
          hash seguro da senha e os carros/setups salvos por você.
        </p>
        <p>
          Não utilizamos login social ou de terceiros no MVP. Os códigos de verificação e de
          recuperação de senha são enviados via Resend e armazenados apenas em formato criptografado
          (hash).
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-xl font-semibold text-foreground">
          2. Cookies, Consent Mode v2 e Publicidade
        </h2>
        <p>
          Respeitamos o Google Consent Mode v2 com bloqueio prévio: todos os sinais opcionais
          (<code>analytics_storage</code>, <code>ad_storage</code>, <code>ad_user_data</code> e{' '}
          <code>ad_personalization</code>) iniciam em <strong>denied</strong>.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong className="text-foreground">Essenciais:</strong> cookie de sessão HttpOnly,
            validação anti-bot Cloudflare Turnstile e gravação local da sua escolha de cookies.
          </li>
          <li>
            <strong className="text-foreground">Estatísticas (GA4):</strong> carregado apenas nas
            páginas públicas e exclusivamente após o seu aceite explícito.
          </li>
          <li>
            <strong className="text-foreground">Publicidade (Google AdSense):</strong> exibida
            somente nas páginas públicas e apenas após autorização. Nunca carregamos anúncios em{' '}
            <code>/login</code>, <code>/workbench</code>, <code>/garage</code> ou{' '}
            <code>/profile</code>.
          </li>
        </ul>
      </section>

      <CookiePreferencesInline />

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-xl font-semibold text-foreground">3. Seus direitos (LGPD)</h2>
        <p>
          Você pode acessar, atualizar ou excluir seus veículos e setups diretamente na sua conta,
          revogar o consentimento de cookies opcionais a qualquer momento acima e consultar nossos{' '}
          <Link href="/termos" className="font-medium text-primary-accessible underline">
            Termos de Uso
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
