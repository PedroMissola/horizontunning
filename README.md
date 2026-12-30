# Horizon Tunning

Plataforma pública de tunagem para **Forza Horizon 6**: catálogo de carros com SEO,
motor de tunagem determinístico, bancada interativa com gráficos, garagem privada
por usuário e agente de IA (Gemini) restrito a administradores.

## Stack

- **Servidor único**: Node.js 22 + Express 5 (`server.js`), uma porta, logs JSON com Pino.
- **Frontend**: Next.js 16 (App Router) + React 19 + Tailwind CSS v4, servido pelo mesmo processo.
- **Banco**: PostgreSQL (`pg`), sem Redis e sem SQLite.
- **Autenticação**: Better Auth (e-mail/username + OTP via Resend) + Cloudflare Turnstile. Veja [AUTH.md](AUTH.md).
- **Hospedagem**: Square Cloud (`squarecloud.config`, 1 GB RAM).

## Estrutura

```text
server.js                 # Entrypoint: Express 5 + Next.js, graceful shutdown
scripts/import-data2.mjs  # Importação manual do catálogo (data2/unified_db_sql)
src/app/                  # Páginas Next.js (/, /cars, /cars/[slug], /login, /workbench, /garage, /profile, /privacidade, /termos)
src/components/           # Componentes React (workbench, garage, profile, ui)
src/modules/              # Rotas da API: auth, catalog, tuner, garage, agent
src/shared/               # db, logger, cache, validação, middlewares (requireAuth, requireAdmin, security)
src/services/motorTunagem/# Física do motor de tunagem (fonte única do cálculo)
src/lib/                  # auth.js (Better Auth) e email.js (Resend)
data2/                    # SQL do catálogo
```

## Rotas principais da API

| Prefixo | Acesso | Descrição |
| --- | --- | --- |
| `/api/auth/*` | público | Better Auth |
| `/api/me` | sessão | Usuário logado (inclui `role`) |
| `/api/v1/catalog/*` | público | Catálogo de carros |
| `/api/v1/tuner/*` | sessão | Cálculo, avaliação (score 0–100, alertas, séries dos gráficos) |
| `/api/v1/garage/*` | sessão | Carros e setups do próprio usuário (isolamento por `userId`) |
| `/api/v1/agent/*` | admin | Agente Gemini (usuário comum recebe 403) |
| `/api/v1/admin/*` | admin | Importação do data2 e manutenção |
| `/health` | público | Health check |

## Variáveis de ambiente

Copie `.env.example` e preencha (no Square Cloud, use a página de variáveis de ambiente).
Principais: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `APP_URL`,
`ADMIN_EMAILS`, `RESEND_API_KEY`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`,
`GEMINI_API_KEY` (nunca gravada no banco), `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GA_ID`,
`NEXT_PUBLIC_ADSENSE_CLIENT`.

## Scripts

```bash
npm install
npm run dev              # desenvolvimento (Next em modo dev)
npm run build            # build de produção do Next.js (.next/)
npm start                # produção (max-old-space-size=768)
npm run typecheck        # next typegen + tsc
npm run db:import-data2  # importa o catálogo no PostgreSQL
node scripts/import-data2.mjs --status   # confere a importação
npm run test:onda1 / test:onda2 / test:onda3   # testes de integração (exigem DATABASE_URL)
```

## Deploy (Square Cloud)

O Square Cloud não roda o build: o diretório `.next/` de produção é versionado.
Antes de cada deploy rode `npm run build` e faça commit do `.next/` gerado
(`.next/cache`, `trace` e `types` são ignorados). Arquivos de desenvolvimento
(`scripts/test-*.mjs`, `.agents/`, `PROJECT.md`, `motor_de_tunagem.txt`) ficam fora do
upload via `.squareignore`.

Após o primeiro deploy, carregue o catálogo uma vez: `npm run db:import-data2`
(ou `POST /api/v1/admin/data2/import` logado como admin).