#!/usr/bin/env node
/**
 * Suíte automatizada de verificação da Onda 1:
 *  - Servidor único Express 5 + /health (no-store + rssMb) + headers helmet
 *  - Catálogo público + paginação Zod + cache LRU (MISS -> HIT)
 *  - Better Auth + proteção contra auto-promoção (role: 'admin' ignorado) + ADMIN_EMAILS
 *  - Isolamento multi-tenant anti-IDOR (userA vs userB -> 404 em todas as mutações/leituras cruzadas)
 *  - RBAC estrito (anônimo -> 401, user -> 200 no tuner e 403 em agent/admin, admin -> 200)
 *  - Contratos Zod .strict() (422) e JSON malformado (400)
 *  - Higiene de logs Pino (JSON puro, sem ANSI, sem emojis, com redaction)
 *  - Graceful shutdown (SIGTERM -> exit 0)
 *
 * Uso local autônomo (sobe server.js em porta de teste + stub Turnstile local):
 *   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5439/horizontunning node scripts/test-onda1.mjs
 */

import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { Pool } = require('pg');

const DATABASE_URL = process.env.DATABASE_URL;
const EXTERNAL_BASE = process.env.TEST_BASE_URL ? process.env.TEST_BASE_URL.replace(/\/+$/, '') : null;

if (!EXTERNAL_BASE && !DATABASE_URL) {
    console.error('Defina DATABASE_URL para executar a suíte autônoma test-onda1.mjs.');
    process.exit(1);
}

const TEST_PORT = Number(process.env.TEST_PORT || 3410);
const TURNSTILE_SECRET = '1x0000000000000000000000000000000AA';
const TURNSTILE_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
const sufixo = Date.now().toString(36);
const senha = 'SenhaOnda1#2026';

const userAData = {
    email: `usera_${sufixo}@example.com`,
    username: `usera_${sufixo}`,
    name: 'Piloto A'
};
const userBData = {
    email: `userb_${sufixo}@example.com`,
    username: `userb_${sufixo}`,
    name: 'Piloto B'
};
const adminData = {
    email: `admin_${sufixo}@example.com`,
    username: `admin_${sufixo}`,
    name: 'Admin Onda1'
};

let falhas = 0;
let passed = 0;
let baseUrl = EXTERNAL_BASE || `http://127.0.0.1:${TEST_PORT}`;
let serverProc = null;
let turnstileServer = null;
let capturedLogs = [];
const secretValues = [];

function check(name, cond, detail = '') {
    if (cond) {
        passed += 1;
        console.log(`PASS  ${name}${detail ? ` (${detail})` : ''}`);
    } else {
        falhas += 1;
        console.log(`FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
    }
}

async function startTurnstileStub() {
    return new Promise((resolve) => {
        const srv = http.createServer((req, res) => {
            let raw = '';
            req.on('data', (chunk) => { raw += chunk; });
            req.on('end', () => {
                let secret = '';
                let response = '';
                const ct = String(req.headers['content-type'] || '');
                if (ct.includes('application/json')) {
                    try {
                        const parsed = JSON.parse(raw || '{}');
                        secret = parsed.secret || '';
                        response = parsed.response || '';
                    } catch {
                        // invalid json
                    }
                } else {
                    const params = new URLSearchParams(raw);
                    secret = params.get('secret') || '';
                    response = params.get('response') || '';
                }
                const ok = secret === TURNSTILE_SECRET && response === TURNSTILE_TOKEN;
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: ok }));
            });
        });
        srv.listen(0, '127.0.0.1', () => {
            const addr = srv.address();
            resolve({ server: srv, url: `http://127.0.0.1:${addr.port}/siteverify` });
        });
    });
}

async function waitForHealth(url, timeoutMs = 20000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch(`${url}/health`);
            if (res.status === 200) return res;
        } catch {
            // waiting for server
        }
        await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error('Servidor não respondeu em /health no tempo limite.');
}

async function startServer(turnstileUrl, authSecret) {
    secretValues.push(authSecret, senha, TURNSTILE_SECRET, TURNSTILE_TOKEN);

    const env = {
        ...process.env,
        NODE_ENV: 'test',
        PORT: String(TEST_PORT),
        HOST: '127.0.0.1',
        LOG_LEVEL: 'info',
        DATABASE_URL,
        BETTER_AUTH_SECRET: authSecret,
        BETTER_AUTH_URL: baseUrl,
        APP_URL: baseUrl,
        PUBLIC_BASE_URL: baseUrl,
        ADMIN_EMAILS: adminData.email,
        TURNSTILE_SECRET_KEY: TURNSTILE_SECRET,
        TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
        TURNSTILE_VERIFY_URL: turnstileUrl,
        GEMINI_API_KEY: ''
    };

    const proc = spawn('node', ['server.js'], {
        env,
        stdio: ['ignore', 'pipe', 'pipe']
    });

    const handleChunk = (stream) => (buf) => {
        const text = buf.toString('utf8');
        for (const line of text.split('\n')) {
            if (line.trim()) capturedLogs.push({ stream, line });
        }
    };

    proc.stdout.on('data', handleChunk('stdout'));
    proc.stderr.on('data', handleChunk('stderr'));

    await waitForHealth(baseUrl);
    return proc;
}

class ClientSession {
    constructor(name) {
        this.name = name;
        this.cookie = '';
    }

    async request(method, path, body, options = {}) {
        const headers = { ...(options.headers || {}) };
        if (options.rawBody !== undefined) {
            headers['Content-Type'] = options.contentType || 'application/json';
        } else if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
        }
        if (this.cookie) headers.Cookie = this.cookie;

        const payload = options.rawBody !== undefined
            ? options.rawBody
            : (body === undefined ? undefined : JSON.stringify(body));

        const res = await fetch(`${baseUrl}${path}`, {
            method,
            headers,
            body: payload,
            redirect: 'manual'
        });

        const setCookies = typeof res.headers.getSetCookie === 'function'
            ? res.headers.getSetCookie()
            : [];
        if (setCookies.length > 0) {
            const jar = new Map();
            if (this.cookie) {
                for (const part of this.cookie.split('; ')) {
                    const idx = part.indexOf('=');
                    if (idx > 0) jar.set(part.slice(0, idx), part.slice(idx + 1));
                }
            }
            for (const raw of setCookies) {
                const pair = raw.split(';')[0];
                const idx = pair.indexOf('=');
                if (idx > 0) {
                    const k = pair.slice(0, idx).trim();
                    const v = pair.slice(idx + 1).trim();
                    if (v) jar.set(k, v);
                    else jar.delete(k);
                }
            }
            this.cookie = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
            if (this.cookie) secretValues.push(this.cookie);
        }

        const text = await res.text();
        let json = null;
        try {
            json = JSON.parse(text);
        } catch {
            json = null;
        }
        return { status: res.status, headers: res.headers, json, text };
    }
}

async function run() {
    const pool = DATABASE_URL ? new Pool({ connectionString: DATABASE_URL }) : null;
    const authSecret = crypto.randomBytes(36).toString('base64url');
    const createdEmails = [userAData.email, userBData.email, adminData.email];

    try {
        if (!EXTERNAL_BASE) {
            turnstileServer = await startTurnstileStub();
            serverProc = await startServer(turnstileServer.url, authSecret);
        }

        const anon = new ClientSession('anon');
        const userA = new ClientSession('userA');
        const userB = new ClientSession('userB');
        const admin = new ClientSession('admin');

        // 1. Health & Security headers
        const health = await anon.request('GET', '/health');
        const cc = health.headers.get('cache-control') || '';
        check('GET /health retorna 200', health.status === 200);
        check('GET /health Cache-Control no-store', cc.includes('no-store'), cc);
        check('GET /health db up e rssMb válido', health.json?.status === 'ok' && health.json?.db === 'up' && health.json?.rssMb > 0, `rssMb=${health.json?.rssMb}`);
        check('Header X-Content-Type-Options nosniff', health.headers.get('x-content-type-options') === 'nosniff');
        check('Header X-Frame-Options SAMEORIGIN', health.headers.get('x-frame-options') === 'SAMEORIGIN');
        check('Header Content-Security-Policy presente', Boolean(health.headers.get('content-security-policy')));
        check('Header Referrer-Policy presente', Boolean(health.headers.get('referrer-policy')));
        check('Header Permissions-Policy presente', Boolean(health.headers.get('permissions-policy')));
        check('Header X-Powered-By removido', health.headers.get('x-powered-by') === null);

        // 2. Public Catalog + LRU Cache + Zod query validation
        const cat1 = await anon.request('GET', '/api/v1/catalog/cars?page=1&limit=5');
        check('Catálogo público responde 200 sem login', cat1.status === 200 && Array.isArray(cat1.json?.data) && cat1.json.data.length > 0, `source=${cat1.json?.meta?.source}`);
        check('Catálogo 1a chamada é cache miss', cat1.json?.meta?.cache === 'miss' && cat1.headers.get('x-cache') === 'MISS');

        const cat2 = await anon.request('GET', '/api/v1/catalog/cars?page=1&limit=5');
        check('Catálogo 2a chamada é cache hit (LRU)', cat2.status === 200 && cat2.json?.meta?.cache === 'hit' && cat2.headers.get('x-cache') === 'HIT');

        const catLimitBad = await anon.request('GET', '/api/v1/catalog/cars?limit=51');
        check('Catálogo limit=51 retorna 422', catLimitBad.status === 422 && catLimitBad.json?.code === 'VALIDATION_ERROR');

        const catUnknownParam = await anon.request('GET', '/api/v1/catalog/cars?foo=bar');
        check('Catálogo param desconhecido retorna 422', catUnknownParam.status === 422 && catUnknownParam.json?.code === 'VALIDATION_ERROR');

        const firstSlug = cat1.json?.data?.[0]?.slug;
        const catDetail1 = await anon.request('GET', `/api/v1/catalog/cars/${firstSlug}`);
        const catDetail2 = await anon.request('GET', `/api/v1/catalog/cars/${firstSlug}`);
        check('Catálogo detalhe por slug 200 + cache HIT', catDetail1.status === 200 && catDetail2.json?.meta?.cache === 'hit', firstSlug);

        const catMissing = await anon.request('GET', '/api/v1/catalog/cars/nao-existe-slug-xyz-999');
        check('Catálogo slug inexistente retorna 404', catMissing.status === 404);

        // 3. Anonymous 401 checks
        const protectedChecks = [
            ['GET', '/api/me'],
            ['GET', '/api/v1/garage/cars'],
            ['GET', '/api/v1/garage/setups'],
            ['GET', '/api/v1/garage/settings'],
            ['GET', '/api/v1/tuner/fields'],
            ['POST', '/api/v1/tuner/calculate', {}],
            ['POST', '/api/v1/tuner/pipeline', {}],
            ['POST', '/api/v1/agent/pipeline', {}],
            ['POST', '/api/v1/agent/tunning', {}],
            ['GET', '/api/v1/admin/data2/status'],
            ['POST', '/api/v1/admin/data2/import', {}]
        ];
        for (const [m, p, b] of protectedChecks) {
            const r = await anon.request(m, p, b);
            check(`Anônimo recebe 401 em ${m} ${p}`, r.status === 401, `status=${r.status}`);
        }

        // 4. Sign up & RBAC role injection check
        const captchaHeaders = { headers: { 'x-captcha-response': TURNSTILE_TOKEN } };

        const signUpNoCaptcha = await anon.request('POST', '/api/auth/sign-up/email', {
            email: `nocap_${sufixo}@example.com`,
            password: senha,
            name: 'No Cap',
            username: `nocap_${sufixo}`
        });
        check('Sign-up sem Turnstile é bloqueado', signUpNoCaptcha.status >= 400, `status=${signUpNoCaptcha.status}`);

        const suA = await userA.request('POST', '/api/auth/sign-up/email', {
            email: userAData.email,
            password: senha,
            name: userAData.name,
            username: userAData.username,
            displayUsername: userAData.username,
            role: 'admin' // tentativa maliciosa de auto-promoção
        }, captchaHeaders);
        check('Sign-up userA (tentando role=admin) aceito', suA.status === 200, `status=${suA.status}`);

        const suB = await userB.request('POST', '/api/auth/sign-up/email', {
            email: userBData.email,
            password: senha,
            name: userBData.name,
            username: userBData.username,
            displayUsername: userBData.username
        }, captchaHeaders);
        check('Sign-up userB aceito', suB.status === 200, `status=${suB.status}`);

        const suAdmin = await admin.request('POST', '/api/auth/sign-up/email', {
            email: adminData.email,
            password: senha,
            name: adminData.name,
            username: adminData.username,
            displayUsername: adminData.username
        }, captchaHeaders);
        check('Sign-up adminUser aceito', suAdmin.status === 200, `status=${suAdmin.status}`);

        if (pool) {
            const roleRows = await pool.query(
                `SELECT email, role FROM "user" WHERE LOWER(email) = ANY($1::text[])`,
                [createdEmails.map((e) => e.toLowerCase())]
            );
            const roleByEmail = new Map(roleRows.rows.map((r) => [r.email.toLowerCase(), r.role]));
            check('userA NÃO foi promovido a admin via body do sign-up', roleByEmail.get(userAData.email.toLowerCase()) === 'user', `role=${roleByEmail.get(userAData.email.toLowerCase())}`);
            check('userB tem role=user', roleByEmail.get(userBData.email.toLowerCase()) === 'user');
            check('adminUser promovido automaticamente via ADMIN_EMAILS', roleByEmail.get(adminData.email.toLowerCase()) === 'admin', `role=${roleByEmail.get(adminData.email.toLowerCase())}`);

            // Marca e-mails como verificados apenas no banco de teste local
            await pool.query(
                `UPDATE "user" SET "emailVerified" = TRUE WHERE LOWER(email) = ANY($1::text[])`,
                [createdEmails.map((e) => e.toLowerCase())]
            );
        }

        const siA = await userA.request('POST', '/api/auth/sign-in/email', { email: userAData.email, password: senha }, captchaHeaders);
        const siB = await userB.request('POST', '/api/auth/sign-in/email', { email: userBData.email, password: senha }, captchaHeaders);
        const siAdmin = await admin.request('POST', '/api/auth/sign-in/email', { email: adminData.email, password: senha }, captchaHeaders);
        check('Login userA/userB/admin 200', siA.status === 200 && siB.status === 200 && siAdmin.status === 200);

        const meA = await userA.request('GET', '/api/me');
        const meAdmin = await admin.request('GET', '/api/me');
        check('GET /api/me userA retorna role=user', meA.status === 200 && meA.json?.user?.role === 'user');
        check('GET /api/me admin retorna role=admin', meAdmin.status === 200 && meAdmin.json?.user?.role === 'admin');

        // 5. Multi-tenant IDOR isolation (userA vs userB)
        const carA = await userA.request('POST', '/api/v1/garage/cars', {
            nome: 'Audi RS 3 Teste A',
            potencia: 700,
            torque: 850,
            peso: 1450,
            pesoDianteira: 55,
            transmissao: 'AWD'
        });
        const carAId = carA.json?.data?.id;
        check('userA cria carro (201)', carA.status === 201 && Number.isInteger(carAId), `id=${carAId}`);

        const setupA = await userA.request('POST', '/api/v1/garage/setups', {
            nomeSetup: 'Setup Privado A',
            carId: carAId,
            estiloPilotagem: 'Circuito e Rua',
            dados: { pneuDianteiro: 1.9, pneuTraseiro: 1.8 }
        });
        const setupAId = setupA.json?.id;
        check('userA cria setup (201)', setupA.status === 201 && Number.isInteger(setupAId), `id=${setupAId}`);

        const setA = await userA.request('PUT', '/api/v1/garage/settings', {
            activeCarId: carAId,
            unidadePotenciaPadrao: 'cv'
        });
        check('userA salva user_settings (200)', setA.status === 200 && setA.json?.data?.activeCarId === carAId);

        const listCarsB = await userB.request('GET', '/api/v1/garage/cars');
        const listSetupsB = await userB.request('GET', '/api/v1/garage/setups');
        const listSetupsByCarB = await userB.request('GET', `/api/v1/garage/setups?carId=${carAId}`);
        const getSetB = await userB.request('GET', '/api/v1/garage/settings');
        check('userB não vê carros de userA', listCarsB.status === 200 && listCarsB.json?.data?.length === 0);
        check('userB não vê setups de userA', listSetupsB.status === 200 && listSetupsB.json?.data?.length === 0);
        check('userB não vê setups filtrando por carAId', listSetupsByCarB.status === 200 && listSetupsByCarB.json?.data?.length === 0);
        check('userB tem user_settings isolado de userA', getSetB.status === 200 && getSetB.json?.data?.activeCarId === null && getSetB.json?.data?.unidadePotenciaPadrao === 'kW');

        const idorChecks = [
            ['GET', `/api/v1/garage/cars/${carAId}`],
            ['PUT', `/api/v1/garage/cars/${carAId}`, { nome: 'Hack' }],
            ['DELETE', `/api/v1/garage/cars/${carAId}`],
            ['GET', `/api/v1/garage/setups/${setupAId}`],
            ['PUT', `/api/v1/garage/setups/${setupAId}`, { nomeSetup: 'Hack' }],
            ['DELETE', `/api/v1/garage/setups/${setupAId}`],
            ['GET', `/api/v1/garage/setups/${setupAId}/export`],
            ['POST', '/api/v1/garage/setups', { nomeSetup: 'Cross', carId: carAId }],
            ['PUT', '/api/v1/garage/settings', { activeCarId: carAId }]
        ];
        for (const [m, p, b] of idorChecks) {
            const r = await userB.request(m, p, b);
            check(`IDOR bloqueado (${m} ${p} -> 404)`, r.status === 404, `status=${r.status}`);
        }

        // userA ainda consegue excluir o único carro (sem trava global COUNT(*) <= 1)
        const delSetupA = await userA.request('DELETE', `/api/v1/garage/setups/${setupAId}`);
        const delCarA = await userA.request('DELETE', `/api/v1/garage/cars/${carAId}`);
        check('userA deleta setup próprio (200)', delSetupA.status === 200);
        check('userA deleta único carro próprio (200, sem trava global)', delCarA.status === 200);

        // 6. RBAC Tuner vs Agent/Admin
        const validVehicle = {
            nomeCarro: '2020 Audi RS 3 Sedan',
            transmissao: 'AWD',
            posicaoMotor: 'Dianteiro',
            potencia: 700,
            torque: 850,
            peso: 1450,
            pesoDianteira: 55,
            velocidadeMaxima: 330,
            estiloPilotagem: 'Circuito e Rua',
            tipoPneu: 'Semi-Slick'
        };

        const tunerFields = await userA.request('GET', '/api/v1/tuner/fields');
        check('userA acessa GET /api/v1/tuner/fields (200)', tunerFields.status === 200 && Array.isArray(tunerFields.json?.data?.campos));

        const tunerCalc = await userA.request('POST', '/api/v1/tuner/calculate', { fichaCarro: { nomeCarro: '2020 Audi RS 3 Sedan', potencia: 700, torque: 850 } });
        check('userA acessa POST /api/v1/tuner/calculate (200)', tunerCalc.status === 200 && tunerCalc.json?.origem === 'motor-fisico');

        const tunerPipe = await userA.request('POST', '/api/v1/tuner/pipeline', { vehicle: validVehicle });
        check('userA acessa POST /api/v1/tuner/pipeline determinístico (200)', tunerPipe.status === 200 && tunerPipe.json?.stage === 'engine' && tunerPipe.json?.agentValues === null);

        const forbiddenChecks = [
            ['POST', '/api/v1/agent/pipeline', { vehicle: validVehicle }],
            ['POST', '/api/v1/agent/tunning', { fichaCarro: { nomeCarro: 'Audi RS 3' } }],
            ['GET', '/api/v1/admin/data2/status'],
            ['POST', '/api/v1/admin/data2/import', { forcar: false }]
        ];
        for (const [m, p, b] of forbiddenChecks) {
            const r = await userA.request(m, p, b);
            check(`userA recebe 403 em ${m} ${p}`, r.status === 403 && r.json?.code === 'FORBIDDEN_ADMIN_ONLY', `status=${r.status}`);
        }

        const adminStatus = await admin.request('GET', '/api/v1/admin/data2/status');
        const adminPipe = await admin.request('POST', '/api/v1/agent/pipeline', { vehicle: validVehicle });
        const adminTune = await admin.request('POST', '/api/v1/agent/tunning', { fichaCarro: { nomeCarro: '2020 Audi RS 3 Sedan' } });
        check('admin passa por requireAdmin em /api/v1/admin/data2/status (200)', adminStatus.status === 200);
        check('admin passa por requireAdmin em /api/v1/agent/pipeline (200)', adminPipe.status === 200 && adminPipe.status !== 403);
        check('admin passa por requireAdmin em /api/v1/agent/tunning (200)', adminTune.status === 200 && adminTune.status !== 403);

        // 7. Zod .strict() e JSON malformado
        const zApiKey = await admin.request('POST', '/api/v1/agent/tunning', { apiKeyOverride: 'fake-key' });
        check('Zod rejeita apiKeyOverride em /api/v1/agent/tunning (422)', zApiKey.status === 422 && zApiKey.json?.code === 'VALIDATION_ERROR');

        const zGeminiDb = await userA.request('PUT', '/api/v1/garage/settings', { geminiApiKey: 'fake-key' });
        check('Zod rejeita geminiApiKey em /api/v1/garage/settings (422)', zGeminiDb.status === 422 && zGeminiDb.json?.code === 'VALIDATION_ERROR');

        const zUnknownTuner = await userA.request('POST', '/api/v1/tuner/calculate', { foo: 1 });
        check('Zod rejeita campo desconhecido em /api/v1/tuner/calculate (422)', zUnknownTuner.status === 422 && zUnknownTuner.json?.code === 'VALIDATION_ERROR');

        const zModeTuner = await userA.request('POST', '/api/v1/tuner/pipeline', { vehicle: validVehicle, mode: 'full' });
        check('Zod rejeita mode em /api/v1/tuner/pipeline (422)', zModeTuner.status === 422 && zModeTuner.json?.code === 'VALIDATION_ERROR');

        const badJson1 = await userA.request('POST', '/api/v1/tuner/calculate', undefined, { rawBody: '{bad json' });
        const badJson2 = await userA.request('POST', '/api/v1/garage/cars', undefined, { rawBody: '{"nome":' });
        check('JSON malformado em tuner retorna 400 INVALID_JSON', badJson1.status === 400 && badJson1.json?.code === 'INVALID_JSON');
        check('JSON malformado em garage retorna 400 INVALID_JSON', badJson2.status === 400 && badJson2.json?.code === 'INVALID_JSON');

        // 8. Higiene de logs Pino (somente modo autônomo)
        if (!EXTERNAL_BASE) {
            const stdoutLines = capturedLogs.filter((l) => l.stream === 'stdout').map((l) => l.line);
            const allJson = stdoutLines.length > 0 && stdoutLines.every((line) => {
                try {
                    const obj = JSON.parse(line);
                    return obj && typeof obj === 'object';
                } catch {
                    return false;
                }
            });
            const hasAnsi = capturedLogs.some((l) => /\x1b\[/.test(l.line));
            const hasLeakedSecret = capturedLogs.some((l) =>
                secretValues.some((sec) => sec && sec.length >= 8 && l.line.includes(sec))
            );
            const hasEmoji = capturedLogs.some((l) => /\p{Extended_Pictographic}/u.test(l.line));

            check('Logs stdout são JSON puro (Pino)', allJson, `lines=${stdoutLines.length}`);
            check('Logs sem sequências ANSI', !hasAnsi);
            check('Logs sem emojis', !hasEmoji);
            check('Logs sem vazamento de segredos/cookies/senhas', !hasLeakedSecret);

            // Graceful shutdown
            const exitCode = await new Promise((resolve) => {
                const timer = setTimeout(() => {
                    serverProc.kill('SIGKILL');
                    resolve(-1);
                }, 12000);
                serverProc.once('exit', (code) => {
                    clearTimeout(timer);
                    resolve(code);
                });
                serverProc.kill('SIGTERM');
            });
            serverProc = null;
            check('Graceful shutdown via SIGTERM sai com código 0', exitCode === 0, `exitCode=${exitCode}`);
        }
    } finally {
        if (serverProc && serverProc.exitCode === null) {
            serverProc.kill('SIGKILL');
        }
        if (turnstileServer) {
            await new Promise((resolve) => turnstileServer.server.close(() => resolve()));
        }
        if (pool) {
            await pool.query(
                `DELETE FROM "user" WHERE LOWER(email) = ANY($1::text[])`,
                [createdEmails.map((e) => e.toLowerCase())]
            ).catch(() => {});
            await pool.end().catch(() => {});
        }
    }
}

run()
    .catch((err) => {
        falhas += 1;
        console.error('FATAL:', err && err.stack ? err.stack : err);
    })
    .finally(() => {
        console.log(`\nResumo Onda 1: ${passed} OK, ${falhas} falha(s).`);
        process.exit(falhas > 0 ? 1 : 0);
    });
