#!/usr/bin/env node
/**
 * Suíte automatizada de verificação da Onda 3:
 *  - POST /api/v1/tuner/evaluate: 401 anônimo, 422 Zod .strict() (topo e aninhado),
 *    200 autenticado com score (0..100), 8 subsistemas, alertas e 3 séries de gráficos,
 *    além de degradação real de score/alertas para setup desalinhado/extremo.
 *  - Fluxo E2E autenticado completo (userA & userB):
 *    catálogo -> garagem (carro) -> tuner/pipeline -> tuner/evaluate -> salvar setup
 *    -> exportar setup -> atualizar/ler garage/settings -> IDOR 404 para userB em todos
 *    os IDs de userA -> 403 FORBIDDEN_ADMIN_ONLY em POST /api/v1/agent/pipeline.
 *  - SSR de rotas protegidas (/workbench, /garage, /profile, /workbench?car=..., /workbench?setup=...):
 *    307 -> /login (preservando query params) sem sessão; 200 com noindex e zero Ads/GA4/Consent com sessão.
 *  - Medição de rssMb em produção (NODE_ENV=production) em /health e graceful shutdown (SIGTERM -> exit 0).
 *
 * Uso:
 *   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5439/horizontunning node scripts/test-onda3.mjs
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
    console.error('Defina DATABASE_URL para executar scripts/test-onda3.mjs.');
    process.exit(1);
}

const TEST_PORT = Number(process.env.TEST_PORT || 3430);
const TURNSTILE_SECRET = '1x0000000000000000000000000000000AA';
const TURNSTILE_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
const sufixo = Date.now().toString(36);
const senha = 'SenhaOnda3#2026';

const userAData = {
    email: `onda3_usera_${sufixo}@example.com`,
    username: `o3_usera_${sufixo}`,
    name: 'Piloto Onda3 A'
};
const userBData = {
    email: `onda3_userb_${sufixo}@example.com`,
    username: `o3_userb_${sufixo}`,
    name: 'Piloto Onda3 B'
};

const EXPECTED_SUBSYSTEMS = [
    'pneus',
    'alinhamento',
    'arb',
    'molas',
    'amortecimento',
    'aerodinamica',
    'freios',
    'diferencial'
];

const EXPECTED_BALANCE_NAMES = ['Molas', 'ARB', 'Rebound', 'Bump', 'Aero', 'Freio'];

const baseUrl = EXTERNAL_BASE || `http://127.0.0.1:${TEST_PORT}`;

let passed = 0;
let failed = 0;
let serverProc = null;
let turnstileServer = null;

function check(name, cond, detail = '') {
    if (cond) {
        passed += 1;
        console.log(`PASS  ${name}${detail ? ` (${detail})` : ''}`);
    } else {
        failed += 1;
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

async function waitForHealth(url, timeoutMs = 25000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch(`${url}/health`);
            if (res.status === 200) return res;
        } catch {
            // aguardando boot
        }
        await new Promise((r) => setTimeout(r, 300));
    }
    throw new Error('Servidor Next+Express não respondeu em /health no tempo limite.');
}

async function startServer(turnstileUrl, authSecret) {
    const env = {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(TEST_PORT),
        HOST: '127.0.0.1',
        LOG_LEVEL: 'error',
        DATABASE_URL,
        BETTER_AUTH_SECRET: authSecret,
        BETTER_AUTH_URL: baseUrl,
        APP_URL: baseUrl,
        PUBLIC_BASE_URL: baseUrl,
        NEXT_PUBLIC_SITE_URL: baseUrl,
        NEXT_PUBLIC_GA_ID: 'G-TEST123456',
        NEXT_PUBLIC_ADSENSE_CLIENT: 'ca-pub-0000000000000000',
        TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
        TURNSTILE_SECRET_KEY: TURNSTILE_SECRET,
        TURNSTILE_VERIFY_URL: turnstileUrl,
        GEMINI_API_KEY: ''
    };

    const proc = spawn('node', ['server.js'], {
        env,
        stdio: ['ignore', 'pipe', 'pipe']
    });
    proc.stderr.on('data', (chunk) => {
        process.stderr.write(chunk);
    });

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
        if (method !== 'GET' && method !== 'HEAD' && !headers.Origin) {
            headers.Origin = baseUrl;
        }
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

function validateEvaluatePayload(label, body) {
    const scoreGeral = body?.score?.geral;
    const subs = body?.score?.subsistemas;
    const alertas = body?.alertas;
    const balanceSeries = body?.charts?.balanceSeries;
    const rollCurve = body?.charts?.rollPenaltyCurve;
    const subScores = body?.charts?.subsystemScores;

    check(
        `${label}: score.geral inteiro em 0..100`,
        Number.isInteger(scoreGeral) && scoreGeral >= 0 && scoreGeral <= 100,
        `geral=${scoreGeral}`
    );

    const allSubsValid = Boolean(subs) && EXPECTED_SUBSYSTEMS.every((k) => {
        const v = subs[k];
        return Number.isInteger(v) && v >= 0 && v <= 100;
    });
    check(
        `${label}: todos os 8 score.subsistemas inteiros em 0..100`,
        allSubsValid,
        allSubsValid ? JSON.stringify(subs) : `subs=${JSON.stringify(subs)}`
    );

    const alertasValid = Array.isArray(alertas)
        && alertas.length > 0
        && alertas.every((a) =>
            ['ok', 'warn', 'critical'].includes(a?.nivel)
            && typeof a?.subsistema === 'string' && a.subsistema.length > 0
            && typeof a?.titulo === 'string' && a.titulo.length > 0
            && typeof a?.detalhe === 'string' && a.detalhe.length > 0
        );
    check(
        `${label}: alertas não-vazio com estrutura válida`,
        alertasValid,
        `count=${Array.isArray(alertas) ? alertas.length : 'invalid'}`
    );

    const balanceValid = Array.isArray(balanceSeries)
        && balanceSeries.length === 6
        && EXPECTED_BALANCE_NAMES.every((name) => balanceSeries.some((item) => item?.subsistema === name))
        && balanceSeries.every((item) => {
            const sum = Number(item?.dianteiro) + Number(item?.traseiro);
            return Number.isFinite(sum) && Math.abs(sum - 100) <= 0.5;
        });
    check(
        `${label}: charts.balanceSeries (6 subsistemas somando ~100)`,
        balanceValid,
        `len=${Array.isArray(balanceSeries) ? balanceSeries.length : 'invalid'}`
    );

    const atualPoints = Array.isArray(rollCurve) ? rollCurve.filter((p) => p?.atual === true) : [];
    const rollValid = Array.isArray(rollCurve)
        && rollCurve.length >= 13
        && atualPoints.length === 1
        && rollCurve.every((p) => Number.isFinite(p?.delta) && Number.isFinite(p?.gripFactor) && p.gripFactor >= 0.65 && p.gripFactor <= 1.0);
    check(
        `${label}: charts.rollPenaltyCurve (>=13 pontos, 1 marcador atual=true)`,
        rollValid,
        `points=${Array.isArray(rollCurve) ? rollCurve.length : 'invalid'} atualCount=${atualPoints.length}`
    );

    const subScoresValid = Array.isArray(subScores)
        && subScores.length === 8
        && EXPECTED_SUBSYSTEMS.every((k) => subScores.some((s) => s?.subsistema === k && Number.isInteger(s?.score) && s.score >= 0 && s.score <= 100));
    check(
        `${label}: charts.subsystemScores (8 entradas válidas)`,
        subScoresValid,
        `len=${Array.isArray(subScores) ? subScores.length : 'invalid'}`
    );
}

async function run() {
    const pool = DATABASE_URL ? new Pool({ connectionString: DATABASE_URL }) : null;
    const authSecret = crypto.randomBytes(36).toString('base64url');
    const createdEmails = [userAData.email, userBData.email];

    try {
        if (!EXTERNAL_BASE) {
            turnstileServer = await startTurnstileStub();
            serverProc = await startServer(turnstileServer.url, authSecret);
        }

        const anon = new ClientSession('anon');
        const userA = new ClientSession('userA');
        const userB = new ClientSession('userB');
        const captchaHeaders = { headers: { 'x-captcha-response': TURNSTILE_TOKEN } };

        if (pool) {
            await pool.query('DELETE FROM "rateLimit"').catch(() => {});
        }

        // 0. Sign up + verify + sign in userA & userB
        const suA = await userA.request('POST', '/api/auth/sign-up/email', {
            email: userAData.email,
            password: senha,
            name: userAData.name,
            username: userAData.username,
            displayUsername: userAData.username
        }, captchaHeaders);
        const suB = await userB.request('POST', '/api/auth/sign-up/email', {
            email: userBData.email,
            password: senha,
            name: userBData.name,
            username: userBData.username,
            displayUsername: userBData.username
        }, captchaHeaders);
        check('Sign-up userA e userB aceito (200)', suA.status === 200 && suB.status === 200, `A=${suA.status} B=${suB.status}`);

        if (pool) {
            await pool.query(
                `UPDATE "user" SET "emailVerified" = TRUE WHERE LOWER(email) = ANY($1::text[])`,
                [createdEmails.map((e) => e.toLowerCase())]
            );
        }

        const siA = await userA.request('POST', '/api/auth/sign-in/email', { email: userAData.email, password: senha }, captchaHeaders);
        const siB = await userB.request('POST', '/api/auth/sign-in/email', { email: userBData.email, password: senha }, captchaHeaders);
        check('Sign-in userA e userB aceito (200)', siA.status === 200 && siB.status === 200, `A=${siA.status} B=${siB.status}`);

        // 1. POST /api/v1/tuner/evaluate — Contrato e Segurança
        const validVehicle = {
            nomeCarro: '2020 Audi RS 3 Sedan',
            transmissao: 'AWD',
            posicaoMotor: 'Dianteiro',
            potencia: 700,
            torque: 850,
            peso: 1450,
            pesoDianteira: 55,
            velocidadeMaxima: 330,
            estiloPilotagem: 'Circuito',
            tipoPneu: 'Semi-Slick'
        };

        const evalAnon = await anon.request('POST', '/api/v1/tuner/evaluate', { vehicle: validVehicle, setup: {} });
        check('POST /api/v1/tuner/evaluate sem sessão retorna 401', evalAnon.status === 401, `status=${evalAnon.status}`);

        const evalUnknownTop = await userA.request('POST', '/api/v1/tuner/evaluate', {
            vehicle: validVehicle,
            setup: {},
            campoDesconhecido: 123
        });
        check(
            'POST /api/v1/tuner/evaluate rejeita campo desconhecido no topo (422 VALIDATION_ERROR)',
            evalUnknownTop.status === 422 && evalUnknownTop.json?.code === 'VALIDATION_ERROR',
            `status=${evalUnknownTop.status} code=${evalUnknownTop.json?.code}`
        );

        const evalUnknownNested = await userA.request('POST', '/api/v1/tuner/evaluate', {
            vehicle: validVehicle,
            setup: { pneuDianteiro: 2.0, parametroInexistente: 99 }
        });
        check(
            'POST /api/v1/tuner/evaluate rejeita campo desconhecido dentro de setup (422 VALIDATION_ERROR)',
            evalUnknownNested.status === 422 && evalUnknownNested.json?.code === 'VALIDATION_ERROR',
            `status=${evalUnknownNested.status} code=${evalUnknownNested.json?.code}`
        );

        // 2. Fluxo E2E completo userA: Catálogo -> Garagem -> Pipeline -> Evaluate -> Salvar -> Exportar -> Settings
        const catList = await userA.request('GET', '/api/v1/catalog/cars?page=1&limit=5');
        const realSlug = catList.json?.data?.[0]?.slug;
        check(
            'userA busca catálogo (GET /api/v1/catalog/cars?page=1&limit=5 -> 200)',
            catList.status === 200 && Array.isArray(catList.json?.data) && catList.json.data.length > 0 && Boolean(realSlug),
            `slug=${realSlug}`
        );

        const catDetail = await userA.request('GET', `/api/v1/catalog/cars/${realSlug}`);
        check(
            'userA lê detalhe do carro no catálogo (200)',
            catDetail.status === 200 && Boolean(catDetail.json?.data),
            `status=${catDetail.status}`
        );

        const carCreate = await userA.request('POST', '/api/v1/garage/cars', {
            nome: catDetail.json?.data?.displayName || catDetail.json?.data?.name || 'Audi RS 3 Onda 3',
            potencia: validVehicle.potencia,
            torque: validVehicle.torque,
            peso: validVehicle.peso,
            pesoDianteira: validVehicle.pesoDianteira,
            transmissao: validVehicle.transmissao,
            posicaoMotor: validVehicle.posicaoMotor,
            velocidadeMaxima: validVehicle.velocidadeMaxima,
            estiloPilotagem: validVehicle.estiloPilotagem,
            tipoPneu: validVehicle.tipoPneu
        });
        const carAId = carCreate.json?.data?.id;
        check(
            'userA cria carro na garagem (POST /api/v1/garage/cars -> 201)',
            carCreate.status === 201 && Number.isInteger(carAId),
            `carAId=${carAId}`
        );

        const pipeRes = await userA.request('POST', '/api/v1/tuner/pipeline', { vehicle: validVehicle });
        const finalValues = pipeRes.json?.finalValues;
        check(
            'userA executa POST /api/v1/tuner/pipeline (200, stage=engine, finalValues)',
            pipeRes.status === 200
                && pipeRes.json?.stage === 'engine'
                && finalValues !== null
                && typeof finalValues === 'object'
                && Object.keys(finalValues).length >= 26,
            `keys=${finalValues ? Object.keys(finalValues).length : 0}`
        );

        // Avalia o setup completo de 26 parâmetros produzido pelo pipeline
        const evalRef = await userA.request('POST', '/api/v1/tuner/evaluate', {
            vehicle: validVehicle,
            setup: finalValues || {}
        });
        check(
            'userA executa POST /api/v1/tuner/evaluate com finalValues do pipeline (200)',
            evalRef.status === 200 && evalRef.json?.ok === true && evalRef.json?.origem === 'motor-fisico',
            `status=${evalRef.status} score=${evalRef.json?.score?.geral}`
        );
        validateEvaluatePayload('evaluate(referência)', evalRef.json);

        // Avalia setup desalinhado/extremo -> score menor e alertas warn/critical
        const extremeSetup = {
            ...(finalValues || {}),
            pneuDianteiro: 3.6,
            pneuTraseiro: 1.0,
            camberDianteiro: 2.0,
            camberTraseiro: 1.5,
            toeDianteiro: 3.0,
            toeTraseiro: -3.0,
            compDianteira: 14.0,
            retornoDianteiro: 4.0,
            freioBalanco: 30,
            diffDiantDesac: 75,
            diffTrasAcel: 98
        };
        const evalBad = await userA.request('POST', '/api/v1/tuner/evaluate', {
            vehicle: validVehicle,
            setup: extremeSetup
        });
        const refScore = evalRef.json?.score?.geral ?? 0;
        const badScore = evalBad.json?.score?.geral ?? 100;
        const hasWarnOrCritical = Array.isArray(evalBad.json?.alertas)
            && evalBad.json.alertas.some((a) => a.nivel === 'warn' || a.nivel === 'critical');
        check(
            'evaluate(extremo) reduz score.geral e gera alertas warn/critical',
            evalBad.status === 200 && badScore < refScore && hasWarnOrCritical,
            `refScore=${refScore} badScore=${badScore} alerts=${evalBad.json?.alertas?.length}`
        );

        // userA salva setup na garagem
        const setupCreate = await userA.request('POST', '/api/v1/garage/setups', {
            nomeSetup: 'Setup Circuito Onda 3',
            carId: carAId,
            estiloPilotagem: validVehicle.estiloPilotagem,
            scoreFinal: refScore,
            dados: finalValues
        });
        const setupAId = setupCreate.json?.id;
        check(
            'userA salva setup na garagem (POST /api/v1/garage/setups -> 201)',
            setupCreate.status === 201 && Number.isInteger(setupAId),
            `setupAId=${setupAId}`
        );

        // userA exporta setup
        const exportRes = await userA.request('GET', `/api/v1/garage/setups/${setupAId}/export`);
        check(
            'userA exporta setup (GET /api/v1/garage/setups/:id/export -> 200, JSON válido)',
            exportRes.status === 200 && exportRes.json !== null && typeof exportRes.json === 'object',
            `status=${exportRes.status} contentType=${exportRes.headers.get('content-type') || ''}`
        );

        // userA atualiza e verifica garage/settings
        const setPut = await userA.request('PUT', '/api/v1/garage/settings', {
            activeCarId: carAId,
            unidadePotenciaPadrao: 'cv',
            unidadeTorquePadrao: 'kgfm'
        });
        check(
            'userA atualiza garage/settings (PUT -> 200)',
            setPut.status === 200
                && setPut.json?.data?.activeCarId === carAId
                && setPut.json?.data?.unidadePotenciaPadrao === 'cv'
                && setPut.json?.data?.unidadeTorquePadrao === 'kgfm',
            `status=${setPut.status}`
        );

        const setGet = await userA.request('GET', '/api/v1/garage/settings');
        check(
            'userA confirma persistência em GET /api/v1/garage/settings (200)',
            setGet.status === 200
                && setGet.json?.data?.activeCarId === carAId
                && setGet.json?.data?.unidadePotenciaPadrao === 'cv'
                && setGet.json?.data?.unidadeTorquePadrao === 'kgfm',
            `activeCarId=${setGet.json?.data?.activeCarId}`
        );

        // 3. Isolamento multi-tenant anti-IDOR e RBAC de IA (userB)
        const idorMatrix = [
            ['GET', `/api/v1/garage/cars/${carAId}`],
            ['PUT', `/api/v1/garage/cars/${carAId}`, { nome: 'Tentativa IDOR' }],
            ['DELETE', `/api/v1/garage/cars/${carAId}`],
            ['GET', `/api/v1/garage/setups/${setupAId}`],
            ['PUT', `/api/v1/garage/setups/${setupAId}`, { nomeSetup: 'Tentativa IDOR' }],
            ['DELETE', `/api/v1/garage/setups/${setupAId}`],
            ['GET', `/api/v1/garage/setups/${setupAId}/export`],
            ['POST', '/api/v1/garage/setups', { nomeSetup: 'Cross Tenant', carId: carAId }],
            ['PUT', '/api/v1/garage/settings', { activeCarId: carAId }]
        ];
        for (const [m, p, b] of idorMatrix) {
            const r = await userB.request(m, p, b);
            check(`userB recebe 404 (IDOR bloqueado) em ${m} ${p}`, r.status === 404, `status=${r.status}`);
        }

        const agentForbidden = await userB.request('POST', '/api/v1/agent/pipeline', { vehicle: validVehicle });
        check(
            'userB recebe 403 FORBIDDEN_ADMIN_ONLY em POST /api/v1/agent/pipeline',
            agentForbidden.status === 403 && agentForbidden.json?.code === 'FORBIDDEN_ADMIN_ONLY',
            `status=${agentForbidden.status} code=${agentForbidden.json?.code}`
        );

        // 4. Páginas protegidas: SSR, Redirects, Privacidade (noindex + zero Ads/GA4/Consent)
        const protectedPages = [
            { path: '/workbench', expectedQuery: null },
            { path: '/garage', expectedQuery: null },
            { path: '/profile', expectedQuery: null },
            { path: `/workbench?car=${encodeURIComponent(realSlug)}`, expectedQuery: `car=${realSlug}` },
            { path: `/workbench?setup=${setupAId}`, expectedQuery: `setup=${setupAId}` }
        ];

        for (const page of protectedPages) {
            const anonRes = await anon.request('GET', page.path);
            const loc = anonRes.headers.get('location') || '';
            const decodedLoc = decodeURIComponent(loc);
            const queryOk = page.expectedQuery ? decodedLoc.includes(page.expectedQuery) : true;
            check(
                `Anônimo GET ${page.path} retorna 307 -> /login${page.expectedQuery ? ' (preservando query)' : ''}`,
                anonRes.status === 307 && loc.includes('/login') && queryOk,
                `status=${anonRes.status} location=${loc}`
            );
        }

        for (const page of protectedPages) {
            const authRes = await userA.request('GET', page.path);
            const html = authRes.text || '';
            check(
                `userA GET ${page.path} retorna 200`,
                authRes.status === 200,
                `status=${authRes.status}`
            );
            check(
                `${page.path} (autenticado) contém noindex e ZERO Ads/GA4/Consent`,
                /noindex/i.test(html)
                    && !html.includes('adsbygoogle')
                    && !html.includes('googletagmanager.com/gtag/js')
                    && !html.includes('gtag(')
                    && !html.includes("consent', 'default'"),
                `noindex=${/noindex/i.test(html)} ads=${html.includes('adsbygoogle')} gtagJs=${html.includes('googletagmanager.com/gtag/js')} gtagCall=${html.includes('gtag(')} consent=${html.includes("consent', 'default'")}`
            );
            if (page.path === '/workbench') {
                check(
                    '/workbench (userA role=user) NÃO renderiza painel do Agente IA (Admin Only)',
                    !html.includes('Agente de Refinamento IA'),
                    `hasAiPanel=${html.includes('Agente de Refinamento IA')}`
                );
            }
        }

        // 5. Medição de rssMb em produção após fluxo completo E2E + SSR
        const healthRes = await anon.request('GET', '/health');
        const rssMb = healthRes.json?.rssMb;
        check(
            'GET /health (produção pós-E2E+SSR) ok, db=up e rssMb < 1024',
            healthRes.status === 200
                && healthRes.json?.status === 'ok'
                && healthRes.json?.db === 'up'
                && typeof rssMb === 'number'
                && rssMb > 0
                && rssMb < 1024,
            `rssMb=${rssMb}`
        );

        // 6. Graceful shutdown (SIGTERM -> exit 0)
        if (serverProc) {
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
            check('Graceful shutdown (SIGTERM) sai com código 0', exitCode === 0, `exitCode=${exitCode}`);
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
        failed += 1;
        console.error('FATAL:', err && err.stack ? err.stack : err);
    })
    .finally(() => {
        console.log(`\nResumo Onda 3: ${passed} OK, ${failed} falha(s).`);
        process.exit(failed > 0 ? 1 : 0);
    });
