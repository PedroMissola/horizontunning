# Horizon Tunning — notas do projeto

## Arquitetura: 4 serviços no mesmo app
- `server.js` sobe tudo: frontend em 127.0.0.1:3101, api-banco em 3102, api-motor em 3103 e o reverse proxy na porta pública (PORT/HOST).
- `src/proxy/server.js`: único ponto público. Encaminha `/api/gemini/*` para api-motor, `/api/setups|cars|limits` para api-banco e todo o resto para o frontend, sem alterar o caminho. Os cabeçalhos de segurança HTTP ficam aqui.
- `src/frontend/server.js`: `public/`, SEO por rota (`src/seo/paginas.js`), robots.txt, sitemap.xml e `/api/brand-logo` (SVGs estáticos, sem banco).
- `src/api-banco/server.js`: setups, cars e limits (SQLite).
- `src/api-motor/server.js`: `/api/gemini/tunning` (motor físico + agente Gemini).
- Controllers, services, database e seo seguem em `src/` como bibliotecas compartilhadas. O antigo `src/routes.js` foi removido na divisão.
- Portas internas ajustáveis por FRONTEND_PORT, API_BANCO_PORT e API_MOTOR_PORT.
- api-motor também lê settings no banco; `src/database/db.js` usa um pool `pg` compartilhado pelos dois processos (PostgreSQL).
- Rota de API nova: criar no serviço certo e, se o prefixo for novo, ajustar ROTAS_BANCO/ROTAS_MOTOR em `src/proxy/server.js`.

## Banco de dados: PostgreSQL
- `src/database/db.js` conecta via `pg` usando DATABASE_URL ou PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE; TLS pelos certificados base64 em PGSSL_CA_BASE64, PGSSL_CERT_BASE64 e PGSSL_KEY_BASE64.
- Tabelas próprias do app (`cars`, `setups`, `settings`) com colunas camelCase entre aspas; `initDatabase()` cria e faz o seed no boot (`server.js`).
- Controllers são assíncronos e usam `query()` com parâmetros `$n`.
- TLS: `sslmode` na DATABASE_URL sobrepõe o objeto `ssl` do pg e causa "self-signed certificate"; `urlSemSslmode()` remove o parâmetro quando os certificados base64 estão presentes.

## Bancada 2.0 (pipeline com campos habilitáveis)
- A Bancada 2.0 foi absorvida pela aba Tuning & Limites do app (`#visao-tuning` em `public/index.html`): duas abas (1. Veículo & Contexto, 2. Componentes & Limites) e a faixa de pipeline de 4 etapas. `mudarAbaBancada`, `iniciarBancadaTuning` e `atualizarPipelineBancada` ficam no fim de `public/js/interface.js`.
- `#secao-ficha-tecnica-base` nasce dentro do painel de limites e é movida por JS para `#bancada-slot-ficha` no boot: os IDs e o `coletarSetup()` seguem intactos.
- `/setup.html` e `/setup` redirecionam 301 para `/bancada?visao=tuning`; `public/setup.html` e `public/js/setup.js` continuam no repositório como referência do pipeline.
- Catálogo de campos em `src/services/motorTunagem/campos.js` (chave canônica, grupo, unidade, step, dec, minKey/maxKey e aliases como `aero_front` -> `aeroDianteira`).
- `src/services/motorTunagem/pipeline.js`: normalizarCampos (enabled/min/max/lockedReason), validarVeiculo, executarMotor (só campos enabled, respeita faixa e step), aplicarRevisaoAgente (descarta alteração em campo travado e registra aviso), montarChangelog e montarSummary.
- Endpoints: `POST /api/gemini/pipeline` (mode `engine` ou `full`) e `GET /api/gemini/pipeline/demo` em `src/controllers/pipelineController.js`; rotas em `src/api-motor/server.js`.
- Campos `marchas` e `rpmLimite` são de contexto (computavel: false), sempre travados. `currentValue` de campo travado nunca é alterado pelo pipeline.

## Rotas e autenticação
- Landing em `/` (`public/landing.html`); app em `/bancada` (`?visao=` continua funcionando). `/landing` redireciona para `/`.
- Tela de login em `/login` (`public/login.html`), consumindo `/api/auth/*`; chave de site do Turnstile em `GET /api/public-config` (env `TURNSTILE_SITE_KEY`).
- Auth: Better Auth + Resend + Turnstile, detalhes em `AUTH.md`.

## Base unificada FH6 (data2)
- `src/database/importarData2.js` carrega os 7 SQL de `data2/unified_db_sql` no PostgreSQL: remove meta-comandos do psql (`\set`, `\encoding`, `\ir`), divide os comandos respeitando strings/identificadores/`$$`, e roda tudo numa sessão só.
- Controle em `public.data2_import_log` (arquivo, status, comandos, erro): arquivo já `ok`/`aviso` é pulado, então a carga é retomável e idempotente. `forcar: true` reaplica.
- `server.js` chama `iniciarImportacaoData2()` no boot, em segundo plano (não trava o boot). Rotas: `GET /api/data2/status` e `POST /api/data2/importar` em `src/api-banco/server.js`; prefixo `/api/data2` roteado no proxy.
- Schemas criados: `raw_sqlite`, `raw_html`, `core`, `physics` (inclui funções PL/pgSQL do TuneMaster e as views `v_car_complete_profile`, `v_car_stock_vs_max_upgrades`, `v_car_tuning_bounds`, `v_car_stock_road_tune`).
- `06_validation_checks.sql` é o gate de paridade: roda como aviso (não bloqueia) e leva ~15 s; se falhar, o status fica `aviso` com o erro.
- DATABASE_URL precisa apontar para o banco `postgres` do app (não para um nome inventado): o banco hospedado é o `cc334ff325b048f69324b560e6be116c`.
- O banco de trabalho é `horizontunning`, definido em `PGDATABASE`: `db.js` sobrepõe o caminho da DATABASE_URL com esse nome (a senha continua só na URL). Se o banco não existir na instância, `garantirBancoAlvo()` conecta no banco padrão `squarecloud` com as mesmas credenciais e roda `CREATE DATABASE` antes de criar as tabelas.

## Autenticação (Better Auth + Resend + Turnstile)
- `src/lib/auth.js` (CommonJS, carrega o better-auth por `import()` dinâmico) configura username + emailOTP + captcha Turnstile, rate limit em `storage: 'database'` e sessão de 7 dias com cookieCache de 300 s. `iniciarAuth()` roda no boot e aplica o schema com `getMigrations` (idempotente).
- `opcoesAuth({ username, emailOTP, captcha })` recebe os plugins por parâmetro: eles só existem dentro de `iniciarAuth()`, então não podem ser referenciados direto na função.
- `src/lib/email.js` envia os códigos pelo Resend; falha de envio só gera log, nunca derruba o processo.
- `src/middleware/requireAuth.js` valida a sessão e anexa `req.user`/`req.session` (401 sem sessão).
- Rotas montadas em `src/frontend/server.js`: `/api/auth/*splat` (Express 5, antes de qualquer parser de JSON) e `GET /api/me`, com CORS para APP_URL/BETTER_AUTH_URL e header `x-captcha-response` liberado. O proxy já manda esses prefixos para o frontend.
- Variáveis: BETTER_AUTH_SECRET (mín. 32 chars), BETTER_AUTH_URL, APP_URL, RESEND_API_KEY, RESEND_FROM_EMAIL (padrão `onboarding@resend.dev`), TURNSTILE_SECRET_KEY. Sem BETTER_AUTH_SECRET o app sobe, mas `/api/auth/*` responde 503.
- Documentação e script de teste: `AUTH.md` e `scripts/test-auth.mjs`.
