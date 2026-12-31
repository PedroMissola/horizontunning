#!/usr/bin/env node
/**
 * Suíte automatizada de validação da Onda 4 (Catálogo real data2 / pg_core em escala):
 *  - GET /api/v1/catalog/cars?limit=20&page=1: meta.source === 'pg_core', total > 500,
 *    X-Cache MISS -> HIT, nomes/marcas/slugs limpos (sem hashes _&) e peso real (> 100 kg).
 *  - Filtros q, make, drivetrain e class sobre pg_core.
 *  - Detalhe de carro pg_core com hasFullPhysics === true + tuningBounds + rejeição 404
 *    de slug forjado terminando com car_id válido.
 *  - SSR /cars e /cars/<slug> com dados pg_core e JSON-LD BreadcrumbList válido.
 *  - GET /sitemap.xml com centenas de URLs /cars/ do pg_core + medição de latência (ms).
 *  - Fluxo E2E autenticado com carro real do pg_core:
 *    tuner/pipeline -> tuner/evaluate -> garage/cars -> garage/setups -> GET setup.
 *  - Medição de rssMb em /health (produção), logs Pino JSON puro e graceful shutdown.
 *
 * Uso:
 *   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5441/horizontunning node scripts/test-onda4.mjs
 */

import http from 'node:http';
import crypto from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { Pool } = require('pg');

const DATABASE_URL = process.env.DATABASE_URL;
const EXTERNAL_BASE = process.env.TEST_BASE_URL ? process.env.TEST_BASE_URL.replace(/\/+$/, '') : null;

if (!EXTERNAL_BASE && !DATABASE_URL) {
    console.error('Defina DATABASE_URL para executar scripts/test-onda4.mjs.');
    process.exit(1);
}

const TEST_PORT = Number(process.env.TEST_PORT || 3440);
const TURNSTILE_SECRET = '1x0000000000000000000000000000000AA';
const TURNSTILE_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
const sufixo = Date.now().toString(36);
const senha = 'SenhaOnda4#2026';

const userO4 = {
    email: `onda4_user_${sufixo}@example.com`,
    username: `o4_user_${sufixo}`,
    name: 'Piloto Onda4'
};

const baseUrl = EXTERNAL_BASE || `http://127.0.0.1:${TEST_PORT}`;

let passed = 0;
let failed = 0;
let serverProc = null;
let turnstileServer = null;
const capturedLogs = [];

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
        LOG_LEVEL: 'info',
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

    let stdoutBuf = '';
    proc.stdout.on('data', (chunk) => {
        stdoutBuf += chunk.toString('utf8');
        const lines = stdoutBuf.split('\n');
        stdoutBuf = lines.pop() || '';
        for (const line of lines) {
            if (line.trim()) capturedLogs.push({ stream: 'stdout', line: line.trim() });
        }
    });
    proc.stderr.on('data', (chunk) => {
        const text = chunk.toString('utf8');
        for (const line of text.split('\n')) {
            if (line.trim()) capturedLogs.push({ stream: 'stderr', line: line.trim() });
        }
    });

    await waitForHealth(baseUrl);
    return proc;
}

class ClientSession {
    constructor() {
        this.cookie = '';
    }

    async request(method, reqPath, body, options = {}) {
        const headers = { ...(options.headers || {}) };
        if (method !== 'GET' && method !== 'HEAD' && !headers.Origin) {
            headers.Origin = baseUrl;
        }
        if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
        }
        if (this.cookie) headers.Cookie = this.cookie;

        const res = await fetch(`${baseUrl}${reqPath}`, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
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

function buildVehicleAndLimitsFromPgCar(car) {
    const clamp = (val, min, max) => Math.min(max, Math.max(min, val));
    const peso = car.curbWeightKg && car.curbWeightKg >= 200
        ? Math.round(clamp(Number(car.curbWeightKg), 200, 6000))
        : 1400;
    const rawDist = typeof car.weightDistFront === 'number' ? car.weightDistFront : 0.52;
    const pesoDianteira = clamp(
        rawDist <= 1 ? Math.round(rawDist * 1000) / 10 : Math.round(rawDist * 10) / 10,
        10,
        90
    );
    const potencia = car.specs?.stockEnginePowerKw
        ? Math.round(clamp(Number(car.specs.stockEnginePowerKw), 1, 5000) * 10) / 10
        : 400;
    const torque = car.specs?.stockEngineTorqueNm
        ? Math.round(clamp(Number(car.specs.stockEngineTorqueNm), 1, 10000) * 10) / 10
        : 500;
    const velMax = car.specs?.topSpeedMph && car.specs.topSpeedMph > 30
        ? Math.round(clamp(Number(car.specs.topSpeedMph) * 1.60934, 50, 700))
        : 280;

    const vehicle = {
        nomeCarro: String(car.displayName || 'Carro pg_core').slice(0, 160),
        potencia,
        unidadePotencia: 'kW',
        torque,
        unidadeTorque: 'Nm',
        peso,
        pesoDianteira,
        transmissao: ['AWD', 'RWD', 'FWD'].includes(car.drivetrain) ? car.drivetrain : 'RWD',
        posicaoMotor: ['Dianteiro', 'Central', 'Traseiro'].includes(car.specs?.enginePosition)
            ? car.specs.enginePosition
            : 'Dianteiro',
        velocidadeMaxima: velMax,
        tipoPneu: 'Semi-Slick',
        estiloPilotagem: 'Circuito',
        usoUrbano: false
    };
    if (car.specs?.displacementL >= 0.1 && car.specs.displacementL <= 20) {
        vehicle.cilindrada = car.specs.displacementL;
    }
    if (car.specs?.time0to60Sec >= 0.3 && car.specs.time0to60Sec <= 30) {
        vehicle.acel0a97 = car.specs.time0to60Sec;
    }
    if (car.specs?.time0to100Sec >= 0.5 && car.specs.time0to100Sec <= 60) {
        vehicle.acel0a161 = car.specs.time0to100Sec;
    }
    if (car.specs?.latG60 >= 0.2 && car.specs.latG60 <= 5) {
        vehicle.gLateral = car.specs.latG60;
    }

    const limites = {};
    const tb = car.tuningBounds || {};
    if (Number.isFinite(Number(tb.spring_front_min_nmm))) limites.molaDiantMin = Number(tb.spring_front_min_nmm);
    if (Number.isFinite(Number(tb.spring_front_max_nmm))) limites.molaDiantMax = Number(tb.spring_front_max_nmm);
    if (Number.isFinite(Number(tb.spring_rear_min_nmm))) limites.molaTrasMin = Number(tb.spring_rear_min_nmm);
    if (Number.isFinite(Number(tb.spring_rear_max_nmm))) limites.molaTrasMax = Number(tb.spring_rear_max_nmm);
    if (Number(tb.ride_height_front_min_mm) > 0) limites.alturaDiantMin = Math.round((Number(tb.ride_height_front_min_mm) / 10) * 10) / 10;
    if (Number(tb.ride_height_front_max_mm) > 0) limites.alturaDiantMax = Math.round((Number(tb.ride_height_front_max_mm) / 10) * 10) / 10;
    if (Number(tb.ride_height_rear_min_mm) > 0) limites.alturaTrasMin = Math.round((Number(tb.ride_height_rear_min_mm) / 10) * 10) / 10;
    if (Number(tb.ride_height_rear_max_mm) > 0) limites.alturaTrasMax = Math.round((Number(tb.ride_height_rear_max_mm) / 10) * 10) / 10;
    if (Number.isFinite(Number(tb.arb_front_min))) limites.arbDiantMin = Number(tb.arb_front_min);
    if (Number.isFinite(Number(tb.arb_front_max))) limites.arbDiantMax = Number(tb.arb_front_max);
    if (Number.isFinite(Number(tb.arb_rear_min))) limites.arbTrasMin = Number(tb.arb_rear_min);
    if (Number.isFinite(Number(tb.arb_rear_max))) limites.arbTrasMax = Number(tb.arb_rear_max);
    if (Number(tb.aero_front_max_kg) > 0) {
        limites.aeroDiantMax = Number(tb.aero_front_max_kg);
        limites.aeroDiantMin = Math.round(Number(tb.aero_front_max_kg) * 0.4);
    }
    if (Number(tb.aero_rear_max_kg) > 0) {
        limites.aeroTrasMax = Number(tb.aero_rear_max_kg);
        limites.aeroTrasMin = Math.round(Number(tb.aero_rear_max_kg) * 0.4);
    }

    return { vehicle, limites };
}

async function run() {
    let pool = null;
    const anon = new ClientSession();
    const user = new ClientSession();

    try {
        if (!EXTERNAL_BASE) {
            pool = new Pool({ connectionString: DATABASE_URL });
            const stub = await startTurnstileStub();
            turnstileServer = stub;
            const authSecret = crypto.randomBytes(36).toString('base64url');
            serverProc = await startServer(stub.url, authSecret);
        }

        // 1. Listagem paginada pg_core + Cache LRU MISS -> HIT
        const list1 = await anon.request('GET', '/api/v1/catalog/cars?limit=20&page=1');
        const list2 = await anon.request('GET', '/api/v1/catalog/cars?limit=20&page=1');
        const totalCars = Number(list1.json?.pagination?.total || 0);
        const items1 = list1.json?.data || [];

        check(
            'GET /api/v1/catalog/cars?limit=20&page=1 retorna 200 e source=pg_core',
            list1.status === 200 && list1.json?.meta?.source === 'pg_core',
            `source=${list1.json?.meta?.source}`
        );
        check('Catálogo pg_core possui > 500 carros', totalCars > 500, `total=${totalCars}`);
        check(
            '1ª chamada é X-Cache: MISS (meta.cache=miss)',
            list1.headers.get('x-cache') === 'MISS' && list1.json?.meta?.cache === 'miss',
            `x-cache=${list1.headers.get('x-cache')}`
        );
        check(
            '2ª chamada é X-Cache: HIT (meta.cache=hit)',
            list2.headers.get('x-cache') === 'HIT' && list2.json?.meta?.cache === 'hit',
            `x-cache=${list2.headers.get('x-cache')}`
        );

        const cleanLabels = items1.length === 20 && items1.every((c) => (
            Boolean(c.make) && !/^_&/.test(c.make)
            && Boolean(c.displayName) && !/^_&/.test(c.displayName)
            && Boolean(c.slug) && !c.slug.includes('_&')
        ));
        check('Todos os 20 itens possuem make, displayName e slug limpos (sem hashes _&)', cleanLabels);

        const weightsValid = items1
            .filter((c) => c.curbWeightKg !== null && c.curbWeightKg !== undefined)
            .every((c) => Number(c.curbWeightKg) > 100 && Number(c.curbWeightKg) < 10000);
        check('Pesos curbWeightKg convertidos corretamente (> 100 kg)', weightsValid);

        // 2. Filtros q, make, drivetrain e class sobre pg_core
        const qRes = await anon.request('GET', '/api/v1/catalog/cars?q=Ferrari&limit=10');
        check(
            'Filtro q=Ferrari funciona em pg_core',
            qRes.status === 200 && qRes.json?.meta?.source === 'pg_core' && (qRes.json?.pagination?.total || 0) > 0,
            `total=${qRes.json?.pagination?.total}`
        );

        const makeRes = await anon.request('GET', '/api/v1/catalog/cars?make=Porsche&limit=10');
        const makeItems = makeRes.json?.data || [];
        check(
            'Filtro make=Porsche funciona em pg_core',
            makeRes.status === 200 && makeItems.length > 0 && makeItems.every((c) => /porsche/i.test(c.make || '')),
            `total=${makeRes.json?.pagination?.total}`
        );

        const driveRes = await anon.request('GET', '/api/v1/catalog/cars?drivetrain=AWD&limit=10');
        const driveItems = driveRes.json?.data || [];
        check(
            'Filtro drivetrain=AWD funciona em pg_core',
            driveRes.status === 200 && driveItems.length > 0 && driveItems.every((c) => c.drivetrain === 'AWD'),
            `total=${driveRes.json?.pagination?.total}`
        );

        const classRes = await anon.request('GET', '/api/v1/catalog/cars?class=S1&limit=10');
        const classItems = classRes.json?.data || [];
        check(
            'Filtro class=S1 funciona em pg_core',
            classRes.status === 200 && classItems.length > 0 && classItems.every((c) => c.classLetter === 'S1'),
            `total=${classRes.json?.pagination?.total}`
        );

        // 3. Detalhe de carro real com hasFullPhysics === true + tuningBounds + rejeição de slug forjado
        const targetSummary = (qRes.json?.data || []).find((c) => c.hasFullPhysics) || items1.find((c) => c.hasFullPhysics);
        check('Carro pg_core com hasFullPhysics=true encontrado', Boolean(targetSummary?.slug), targetSummary?.slug || 'nenhum');

        const detail1 = await anon.request('GET', `/api/v1/catalog/cars/${targetSummary.slug}`);
        const detail2 = await anon.request('GET', `/api/v1/catalog/cars/${targetSummary.slug}`);
        const car = detail1.json?.data;
        const tb = car?.tuningBounds;

        check(
            'Detalhe pg_core retorna 200 com MISS -> HIT',
            detail1.status === 200
            && detail1.json?.meta?.source === 'pg_core'
            && detail1.headers.get('x-cache') === 'MISS'
            && detail2.headers.get('x-cache') === 'HIT',
            `slug=${targetSummary.slug}`
        );
        check(
            'Detalhe pg_core tem specs físicas reais (peso, potência, torque)',
            Number(car?.curbWeightKg) >= 200
            && Number(car?.specs?.stockEnginePowerKw) > 20
            && Number(car?.specs?.stockEngineTorqueNm) > 50,
            `kg=${car?.curbWeightKg} kW=${car?.specs?.stockEnginePowerKw} Nm=${car?.specs?.stockEngineTorqueNm} pos=${car?.specs?.enginePosition} dispL=${car?.specs?.displacementL}`
        );
        check(
            'Detalhe pg_core contém tuningBounds reais de physics.v_car_tuning_bounds',
            Boolean(tb)
            && Number.isFinite(Number(tb.spring_front_min_nmm))
            && Number.isFinite(Number(tb.ride_height_front_min_mm))
            && Number.isFinite(Number(tb.arb_front_min))
            && Number.isFinite(Number(tb.aero_front_max_kg)),
            `springF=[${tb?.spring_front_min_nmm},${tb?.spring_front_max_nmm}] rhF=[${tb?.ride_height_front_min_mm},${tb?.ride_height_front_max_mm}]mm aeroFMax=${tb?.aero_front_max_kg}`
        );

        const forgedRes = await anon.request('GET', `/api/v1/catalog/cars/fake-invalid-slug-${car.id}`);
        check(
            'Slug forjado terminando com car_id válido retorna 404',
            forgedRes.status === 404,
            `status=${forgedRes.status}`
        );

        // 4. SSR /cars e /cars/<slug> com pg_core
        const ssrCars = await anon.request('GET', '/cars');
        check(
            'SSR GET /cars retorna 200 com pg_core e total real (sem _&)',
            ssrCars.status === 200
            && ssrCars.text.includes('pg_core')
            && ssrCars.text.includes(String(totalCars))
            && !ssrCars.text.includes('_&'),
            `status=${ssrCars.status} total=${totalCars}`
        );

        const ssrDetail = await anon.request('GET', `/cars/${car.slug}`);
        const ldMatch = ssrDetail.text.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
        let ldValid = false;
        if (ldMatch) {
            try {
                const parsed = JSON.parse(ldMatch[1]);
                ldValid = parsed['@type'] === 'BreadcrumbList' && Array.isArray(parsed.itemListElement);
            } catch {
                ldValid = false;
            }
        }
        check(
            'SSR GET /cars/<slug> retorna 200 com displayName, specs e limites data2',
            ssrDetail.status === 200
            && ssrDetail.text.includes(car.displayName)
            && ssrDetail.text.includes('Limites de tunagem (data2)')
            && ssrDetail.text.includes('kg')
            && ssrDetail.text.includes('kW')
            && ssrDetail.text.includes('Nm'),
            `status=${ssrDetail.status}`
        );
        check('SSR /cars/<slug> contém JSON-LD BreadcrumbList válido', ldValid);

        // 5. GET /sitemap.xml em escala pg_core
        const t0 = performance.now();
        const sitemapRes = await anon.request('GET', '/sitemap.xml');
        const sitemapMs = Number((performance.now() - t0).toFixed(1));
        const carUrlsCount = (sitemapRes.text.match(/\/cars\/[^<]+<\/loc>/g) || []).length;
        check(
            'GET /sitemap.xml retorna 200, XML válido e todos os carros pg_core',
            sitemapRes.status === 200
            && sitemapRes.text.includes('<urlset')
            && sitemapRes.text.includes('</urlset>')
            && carUrlsCount > 500
            && carUrlsCount === totalCars,
            `carUrls=${carUrlsCount} total=${totalCars} sitemapMs=${sitemapMs}`
        );

        // 6. Fluxo E2E autenticado com carro real do pg_core
        if (!EXTERNAL_BASE && pool) {
            const signUp = await user.request('POST', '/api/auth/sign-up/email', {
                email: userO4.email,
                password: senha,
                name: userO4.name,
                username: userO4.username
            }, {
                headers: { 'x-captcha-response': TURNSTILE_TOKEN }
            });
            check('Sign-up userO4 aceito (200)', signUp.status === 200, `status=${signUp.status}`);

            await pool.query(
                `UPDATE "user" SET "emailVerified" = TRUE WHERE LOWER(email) = LOWER($1)`,
                [userO4.email]
            );

            const signIn = await user.request('POST', '/api/auth/sign-in/email', {
                email: userO4.email,
                password: senha
            }, {
                headers: { 'x-captcha-response': TURNSTILE_TOKEN }
            });
            check('Sign-in userO4 aceito (200)', signIn.status === 200, `status=${signIn.status}`);

            const { vehicle, limites } = buildVehicleAndLimitsFromPgCar(car);
            const { unidadePotencia: _up, unidadeTorque: _ut, ...pipelineVehicle } = vehicle;
            const pipeRes = await user.request('POST', '/api/v1/tuner/pipeline', {
                vehicle: {
                    ...pipelineVehicle,
                    ...(car.numGears ? { marchas: car.numGears } : {}),
                    ...(car.specs?.redlineRpm ? { rpmLimite: Math.min(12000, Math.max(1000, car.specs.redlineRpm)) } : {})
                },
                limites
            });
            const finalValues = pipeRes.json?.finalValues || {};

            check(
                'POST /api/v1/tuner/pipeline com carro pg_core retorna 200 (stage=engine)',
                pipeRes.status === 200
                && pipeRes.json?.stage === 'engine'
                && Object.keys(finalValues).length >= 26,
                `status=${pipeRes.status} keys=${Object.keys(finalValues).length}`
            );

            const evalRes = await user.request('POST', '/api/v1/tuner/evaluate', {
                vehicle,
                setup: finalValues,
                limites
            });
            const scoreGeral = evalRes.json?.score?.geral;
            check(
                'POST /api/v1/tuner/evaluate com carro pg_core retorna 200 e score 0..100',
                evalRes.status === 200
                && Number.isInteger(scoreGeral) && scoreGeral >= 0 && scoreGeral <= 100
                && Array.isArray(evalRes.json?.alertas)
                && Array.isArray(evalRes.json?.charts?.balanceSeries)
                && Array.isArray(evalRes.json?.charts?.rollPenaltyCurve)
                && Array.isArray(evalRes.json?.charts?.subsystemScores),
                `status=${evalRes.status} score=${scoreGeral}`
            );

            const carCreate = await user.request('POST', '/api/v1/garage/cars', {
                nome: vehicle.nomeCarro,
                potencia: vehicle.potencia,
                unidadePotencia: 'kW',
                torque: vehicle.torque,
                unidadeTorque: 'Nm',
                peso: vehicle.peso,
                pesoDianteira: vehicle.pesoDianteira,
                ...(vehicle.cilindrada ? { cilindrada: vehicle.cilindrada } : {}),
                transmissao: vehicle.transmissao,
                posicaoMotor: vehicle.posicaoMotor,
                velocidadeMaxima: vehicle.velocidadeMaxima,
                ...(vehicle.acel0a97 ? { acel0a97: vehicle.acel0a97 } : {}),
                ...(vehicle.acel0a161 ? { acel0a161: vehicle.acel0a161 } : {}),
                ...(vehicle.gLateral ? { gLateral: vehicle.gLateral } : {}),
                tipoPneu: vehicle.tipoPneu,
                estiloPilotagem: vehicle.estiloPilotagem,
                usoUrbano: false,
                limites
            });
            const createdCarId = carCreate.json?.data?.id;
            check(
                'POST /api/v1/garage/cars com carro pg_core retorna 201',
                carCreate.status === 201 && Number.isInteger(createdCarId),
                `status=${carCreate.status} carId=${createdCarId}`
            );

            const setupCreate = await user.request('POST', '/api/v1/garage/setups', {
                nomeSetup: `${vehicle.nomeCarro} — Circuito (Onda 4)`.slice(0, 160),
                carId: createdCarId,
                estiloPilotagem: 'Circuito',
                scoreFinal: scoreGeral,
                geradoPorIa: false,
                dados: {
                    ...finalValues,
                    estiloPilotagem: 'Circuito',
                    transmissao: vehicle.transmissao,
                    posicaoMotor: vehicle.posicaoMotor,
                    tipoPneu: 'Semi-Slick',
                    peso: vehicle.peso,
                    potencia: vehicle.potencia,
                    unidadePotencia: 'kW',
                    torque: vehicle.torque,
                    unidadeTorque: 'Nm',
                    pesoDianteira: vehicle.pesoDianteira,
                    velocidadeMaxima: vehicle.velocidadeMaxima
                }
            });
            const createdSetupId = setupCreate.json?.data?.id;
            check(
                'POST /api/v1/garage/setups com setup pg_core retorna 201',
                setupCreate.status === 201 && Number.isInteger(createdSetupId),
                `status=${setupCreate.status} setupId=${createdSetupId}`
            );

            const setupRead = await user.request('GET', `/api/v1/garage/setups/${createdSetupId}`);
            check(
                'GET /api/v1/garage/setups/:id confirma persistência',
                setupRead.status === 200 && setupRead.json?.data?.id === createdSetupId,
                `status=${setupRead.status}`
            );
        }

        // 7. /health RSS, Logs Pino e Graceful Shutdown
        const healthRes = await anon.request('GET', '/health');
        const rssMb = Number(healthRes.json?.rssMb || 0);
        check(
            'GET /health (produção pós-pg_core + sitemap.xml) ok, db=up e rssMb < 1024',
            healthRes.status === 200 && healthRes.json?.status === 'ok' && healthRes.json?.db === 'up' && rssMb > 0 && rssMb < 1024,
            `rssMb=${rssMb}`
        );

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
            const hasEmoji = capturedLogs.some((l) => /\p{Extended_Pictographic}/u.test(l.line));

            check('Logs stdout são JSON puro (Pino)', allJson, `lines=${stdoutLines.length}`);
            check('Logs sem sequências ANSI', !hasAnsi);
            check('Logs sem emojis', !hasEmoji);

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
                `DELETE FROM "user" WHERE LOWER(email) = LOWER($1)`,
                [userO4.email]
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
        console.log(`\nResumo Onda 4: ${passed} OK, ${failed} falha(s).`);
        process.exit(failed > 0 ? 1 : 0);
    });
