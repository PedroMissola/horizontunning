# Autenticação do Horizon Tunning (Better Auth + Resend + PostgreSQL)

Login próprio, sem provedores terceiros. Sessões, códigos OTP e rate limit ficam
exclusivamente no PostgreSQL do app (sem Redis).

## Arquivos

| Arquivo | Papel |
| --- | --- |
| `src/lib/auth.js` | Configuração do Better Auth, plugins (`username`, `emailOTP`, `captcha`), rate limit e aplicação do schema no boot |
| `src/lib/email.js` | Cliente Resend e montagem dos e-mails de código (HTML + texto) |
| `src/shared/middleware/requireAuth.js` | Protege rotas: valida a sessão e anexa `req.user` / `req.session`, ou responde 401 |
| `src/shared/middleware/requireAdmin.js` | Exige `role === "admin"`; demais usuários recebem 403 |
| `src/modules/auth/routes.js` | Monta `/api/auth/*` (antes de qualquer parser de JSON), `GET /api/me` e `GET /api/public-config` |
| `server.js` | Servidor único: chama `iniciarAuth()` no boot e serve API + Next.js |
| `scripts/test-auth.mjs` | Teste ponta a ponta dos fluxos |

## Variáveis de ambiente

Configure na página **Variáveis de Ambiente** do app no dashboard.

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `DATABASE_URL` | já existe | Conexão do PostgreSQL do app |
| `BETTER_AUTH_SECRET` | sim | Segredo HMAC dos cookies/tokens, mínimo 32 caracteres. Gerar com `openssl rand -base64 48` |
| `BETTER_AUTH_URL` | sim | URL base da API, ex.: `https://horizontunning.squareweb.app` |
| `APP_URL` | sim | URL do frontend (CORS e `trustedOrigins`) |
| `RESEND_API_KEY` | sim | Chave da API do Resend |
| `RESEND_FROM_EMAIL` | recomendada | Remetente verificado, ex.: `Horizon Tunning <auth@seudominio.com>`. Sem domínio verificado, use `onboarding@resend.dev` |
| `TURNSTILE_SECRET_KEY` | sim | Chave secreta do Cloudflare Turnstile |
| `TURNSTILE_SITE_KEY` | sim | Chave de site do Cloudflare Turnstile, usada pelo widget em `/login` (é pública) |
| `ADMIN_EMAILS` | recomendada | E-mails (separados por vírgula) promovidos a `role: "admin"` |

Sem `BETTER_AUTH_SECRET` (ou com menos de 32 caracteres) o app sobe normalmente,
mas `/api/auth/*` responde 503 e o log registra `Autenticação indisponível no boot`.

### Chaves de teste oficiais do Cloudflare Turnstile (só local/CI)

- Site key (sempre passa): `1x00000000000000000000AA`
- Secret key (sempre passa): `1x0000000000000000000000000000000AA`
- Secret key (sempre falha): `2x0000000000000000000000000000000AA`
- Token de teste: `XXXX.DUMMY.TOKEN.XXXX`

O frontend envia o token do widget no header **`x-captcha-response`**.

## Schema do PostgreSQL

Aplicado automaticamente no boot por `iniciarAuth()` (idempotente, via
`getMigrations` do `better-auth/db/migration`). Tabelas criadas: `user` (com
`username` e `displayUsername`), `session`, `account`, `verification` e `rateLimit`.

Para aplicar manualmente, com as variáveis de ambiente carregadas:

```bash
node -e "import('better-auth/db/migration').then(async m => { const { runMigrations } = await m.getMigrations(require('./src/lib/auth').__opcoesAuth()); await runMigrations(); console.log('schema aplicado'); })"
```

## Endpoints

Base: `/api/auth`. Todas as rotas de escrita aceitam `Content-Type: application/json`.
As marcadas com **captcha** exigem o header `x-captcha-response`.

| Método | Caminho | Captcha | Corpo | Observação |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/is-username-available` | não | `{ "username": "piloto_01" }` | Unicidade case-insensitive |
| POST | `/api/auth/sign-up/email` | sim | `{ "email", "password", "name", "username", "displayUsername"? }` | Dispara o OTP de verificação |
| POST | `/api/auth/email-otp/send-verification-otp` | sim | `{ "email", "type": "email-verification" }` | Reenvio do código |
| POST | `/api/auth/email-otp/verify-email` | não | `{ "email", "otp" }` | 6 dígitos, 5 tentativas |
| POST | `/api/auth/sign-in/email` | sim | `{ "email", "password" }` | Bloqueado sem e-mail verificado |
| POST | `/api/auth/sign-in/username` | sim | `{ "username", "password" }` | Bloqueado sem e-mail verificado |
| POST | `/api/auth/sign-out` | não | `{}` | Invalida a sessão no banco |
| POST | `/api/auth/email-otp/request-password-reset` | sim | `{ "email" }` | Envia o código de reset |
| POST | `/api/auth/email-otp/reset-password` | não | `{ "email", "otp", "password" }` | Revoga as sessões existentes |
| GET | `/api/me` | não | — | Requer cookie de sessão; devolve `user` (com `role`) e `session` |

## Papéis (RBAC) e Proteção de `/api/v1/*`

- O campo `user.role` aceita `"user"` (padrão) ou `"admin"`, definido com `input: false` no Better Auth — qualquer tentativa de enviar `role: "admin"` no cadastro público é ignorada.
- Contas cujo e-mail consta em `ADMIN_EMAILS` (lista separada por vírgula) são promovidas automaticamente para `role: "admin"`.
- O middleware `requireAdmin` verifica `req.user` e `req.user.role === 'admin'`; usuários comuns recebem **HTTP `403`** com `{ ok: false, code: 'FORBIDDEN_ADMIN_ONLY' }`.

| Prefixo | Proteção | Comportamento para não autorizado |
| --- | --- | --- |
| `/api/v1/catalog/*` | Público (somente leitura + `catalogLimiter`) | — |
| `/api/v1/tuner/*` | `requireAuth` + `tunerLimiter` | `401` sem sessão |
| `/api/v1/garage/*` | `requireAuth` + `garageLimiter` + filtro `user_id = req.user.id` | `401` sem sessão; `404` para IDs de outra conta (anti-IDOR) |
| `/api/v1/agent/*` | `requireAuth` + `requireAdmin` + `agentLimiter` | `401` sem sessão; `403` para `role !== 'admin'` |
| `/api/v1/admin/*` | `requireAuth` + `requireAdmin` + `agentLimiter` | `401` sem sessão; `403` para `role !== 'admin'` |

- A chave da API Gemini é lida **exclusivamente** de `process.env.GEMINI_API_KEY`: nunca é gravada no banco de dados nem aceita no corpo das requisições.

## Tela de login e rotas protegidas

`/login` é uma página Next.js (`src/app/login/page.tsx`) com `robots: noindex, nofollow` e zero scripts de Ads/Analytics. Ela consome `/api/auth/*` enviando o token do Turnstile no header `x-captcha-response`; a chave de site vem de `GET /api/public-config` (`{ "turnstileSiteKey": "..." }`), alimentada por `TURNSTILE_SITE_KEY`.
As rotas privadas `/workbench`, `/garage` e `/profile` redirecionam (`307`) para `/login` sem sessão, também com `noindex` e sem Ads/GA4.

## Testes

```bash
TEST_BASE_URL=https://horizontunning.squareweb.app \
TURNSTILE_TOKEN=XXXX.DUMMY.TOKEN.XXXX \
OTP_CODE=123456 \
node scripts/test-auth.mjs
```

- `TEST_BASE_URL` padrão: `https://horizontunning.squareweb.app`
- `TURNSTILE_TOKEN`: token do widget. Para rodar o fluxo completo, o app precisa
  estar com a secret key de teste do Turnstile (`1x0000000000000000000000000000000AA`).
- `OTP_CODE`: código recebido por e-mail. Sem ele, o script valida até o envio do
  código e marca as etapas seguintes como puladas.
- Suítes automatizadas locais (com PostgreSQL 16 via `DATABASE_URL`):
  - `npm run test:onda1` (RBAC, IDOR, auto-promoção bloqueada, Zod, logs Pino)
  - `npm run test:onda2` (SSR, SEO, Consent Mode v2, `/login` sem Ads)
  - `npm run test:onda3` (evaluate, E2E autenticado, rotas privadas)
  - `npm run test:onda4` (catálogo real `data2` / `pg_core` + E2E)
