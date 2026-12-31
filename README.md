# Horizon Tuning

Plataforma pública de tunagem para **Forza Horizon 6** com catálogo indexável (SEO),
motor de tunagem determinístico, bancada interativa com gráficos em tempo real,
garagem privada multi-tenant e agente de IA (Gemini) restrito a administradores.

## Stack

- **Servidor único**: Node.js 22 + Express 5 (`server.js`), porta única, logs JSON puros com **Pino**, `helmet`, `compression`, `express-rate-limit` e graceful shutdown.
- **Frontend**: Next.js 16 (App Router) + React 19 + Tailwind CSS v4 + TypeScript, acoplado no mesmo processo Node.js.
- **Banco de dados**: PostgreSQL (`pg`), sem Redis e sem SQLite.
- **Cache**: `lru-cache` em memória (limite rígido de 500 entradas, TTL de 5 min) para o catálogo público.
- **Autenticação**: Better Auth (e-mail/username + OTP via Resend) + Cloudflare Turnstile. Detalhes em [AUTH.md](AUTH.md).
- **Compliance & Monetização**: Consent Mode v2 em `denied` por padrão, GA4 e AdSense carregados somente após consentimento explícito em rotas públicas.
- **Hospedagem**: Square Cloud (`squarecloud.config`, `MAIN=server.js`, `MEMORY=1024`).

## Estrutura

```text
server.js                    # Entrypoint único: Express 5 + Next.js, /health e graceful shutdown
squarecloud.config           # Configuração Square Cloud (1 GB RAM)
scripts/
 ├── import-data2.mjs        # CLI manual e idempotente para carga do catálogo (data2/unified_db_sql)
 ├── check-predeploy.mjs     # Gate pré-deploy (higiene Git, config, lockfile, BUILD_ID, padrões proibidos)
 ├── test-auth.mjs           # Smoke test de autenticação
 └── test-onda1..4.mjs       # Suítes automatizadas das Ondas 1 a 4
src/
 ├── app/                    # App Router Next.js (/, /cars, /cars/[slug], /login, /workbench, /garage, /profile, /privacidade, /termos, robots.ts, sitemap.ts)
 ├── components/             # Componentes React (layout, analytics, auth, workbench, garage, profile, ui)
 ├── modules/                # API modular /api/v1/*: auth, catalog, garage, tuner, agent (+ admin)
 ├── shared/                 # db.js, logger.js, cache.js, validate.js, limites.js e middlewares (security, requireAuth, requireAdmin)
 ├── services/motorTunagem/  # Física determinística e avaliação (score 0–100, alertas, séries de gráficos)
 ├── lib/                    # auth.js (Better Auth), email.js (Resend), catalog.ts, session.ts, consent.ts
 ├── database/importarData2.js # Importador SQL retomável (data2_import_log)
 └── data/catalogoFH6.js     # Fallback estático caso schemas core/physics ainda não existam
data2/unified_db_sql/        # Bundle SQL da base unificada FH6 (schemas raw_sqlite, raw_html, core, physics)
```

## Rotas principais da API

| Prefixo | Acesso | Descrição |
| --- | --- | --- |
| `/health` | público | Status, conectividade DB, `rssMb` e uptime (`no-store`) |
| `/api/auth/*` | público | Better Auth (montado antes de qualquer `express.json()`) |
| `/api/me` | sessão | Dados da sessão e usuário logado (incluindo `role`) |
| `/api/public-config` | público | Chaves públicas (ex.: `turnstileSiteKey`) |
| `/api/v1/catalog/*` | público | Catálogo paginado, filtros (`q`, `make`, `drivetrain`, `class`), detalhe por slug e cache LRU (`X-Cache: MISS/HIT`) |
| `/api/v1/tuner/*` | sessão | Definição de campos (`/fields`), cálculo (`/calculate`), pipeline determinístico (`/pipeline`) e avaliação (`/evaluate`) |
| `/api/v1/garage/*` | sessão | CRUD de carros, setups, exportação e preferências isolados por `user_id` |
| `/api/v1/agent/*` | admin | Agente Gemini (`requireAdmin`, demais contas recebem HTTP `403`) |
| `/api/v1/admin/*` | admin | Status e disparo de importação do `data2` (`requireAdmin`, HTTP `403` para não-admin) |

## Banco de dados PostgreSQL (Square Cloud)

- `src/shared/db.js` conecta via `DATABASE_URL` ou `PGHOST`/`PGPORT`/`PGUSER`/`PGPASSWORD`/`PGDATABASE`, usando um pool `pg` único.
- **Notas importantes para Square Cloud:**
  - `PGDATABASE` sobrescreve o nome do banco presente no caminho da `DATABASE_URL` (mantendo usuário/senha da URL). Se o banco alvo ainda não existir na instância, `garantirBancoAlvo()` tenta conectá-lo via banco padrão `squarecloud` para criá-lo antes das migrations.
  - Certificados TLS em base64 (`PGSSL_CA_BASE64`, `PGSSL_CERT_BASE64`, `PGSSL_KEY_BASE64`) habilitam `ssl: { rejectUnauthorized: true }`, e `urlSemSslmode()` remove automaticamente o parâmetro `sslmode` da `DATABASE_URL` para evitar que ele sobrescreva o objeto `ssl` do `pg` (erro de *self-signed certificate*).
  - Sem certificados base64, conexões com `sslmode=require|verify-ca|verify-full` ou `PGSSLMODE=require` também usam verificação TLS estrita (`rejectUnauthorized: true`).
- A carga do `data2/unified_db_sql` **não roda mais no boot** (evita pico de RAM/OOM no container de 1 GB). Ela é feita manualmente via `npm run db:import-data2` ou pelo endpoint admin `POST /api/v1/admin/data2/import` e controlada pela tabela `data2_import_log`.

## Variáveis de ambiente

Copie `.env.example` para uso local ou configure todas no painel da Square Cloud:

- **Servidor & Banco**: `PORT`, `HOST`, `NODE_ENV`, `LOG_LEVEL`, `DATABASE_URL`, `PGDATABASE`, `PGSSL_CA_BASE64`, `PGSSL_CERT_BASE64`, `PGSSL_KEY_BASE64`.
- **Auth & RBAC**: `BETTER_AUTH_SECRET` (mín. 32 chars), `BETTER_AUTH_URL`, `APP_URL`, `PUBLIC_BASE_URL`, `ADMIN_EMAILS` (lista separada por vírgula promovida a `role: "admin"`).
- **E-mail & Anti-Bot**: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`.
- **IA (Admin-only)**: `GEMINI_API_KEY` (somente env; nunca gravada no banco nem aceita no body), `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS`.
- **Frontend Público (SEO / Ads / Analytics)**: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_ADSENSE_CLIENT`.

## Scripts

```bash
npm install                              # instala dependências (lockfile versionado)
npm run dev                              # desenvolvimento (Express + Next dev)
npm run typecheck                        # next typegen && tsc --noEmit
npm run build                            # gera build de produção do Next.js (.next/)
npm run check:predeploy                  # gate pré-deploy (higiene, config, lockfile, BUILD_ID, segurança)
npm start                                # produção (NODE_OPTIONS=--max-old-space-size=768 node server.js)
npm run db:import-data2                  # importa data2/unified_db_sql no PostgreSQL (idempotente)
node scripts/import-data2.mjs --status   # verifica status dos 7 arquivos SQL em data2_import_log
npm run test:auth                        # teste ponta a ponta de autenticação
npm run test:onda1                       # segurança, RBAC, IDOR, Zod, cache, logs Pino
npm run test:onda2                       # Next.js SSR, SEO, Consent Mode v2, robots/sitemap
npm run test:onda3                       # evaluate, E2E bancada/garagem/perfil, rotas privadas
npm run test:onda4                       # validação real do catálogo data2/pg_core em escala
```

## Deploy na Square Cloud

`.gitignore` exclui `.next/` e `tsconfig.tsbuildinfo` do Git, enquanto `.squareignore` **mantém** `.next/` (ignorando apenas `.next/cache/`, traces, tipos e dev) e remove artefatos de desenvolvimento (`data2/etl/`, `data2/docker/`, `scripts/test-*.mjs`, `.agents/`, `PROJECT.md`, `motor_de_tunagem.txt`).

Fluxo recomendado:
1. Configure todas as variáveis de ambiente no painel da Square Cloud.
2. Localmente / CI: `npm run typecheck && npm run build && npm run check:predeploy`.
3. Faça o upload/deploy do pacote contendo `.next/` gerado (respeitando `.squareignore`).
4. Após o app subir saudável em `/health`, execute a carga inicial do catálogo uma vez:
   ```bash
   npm run db:import-data2
   node scripts/import-data2.mjs --status
   ```
   (ou dispare `POST /api/v1/admin/data2/import` autenticado como `admin`).
5. Valide `/health`, `/cars`, `/robots.txt`, `/sitemap.xml` e o fluxo de Consent Mode v2.