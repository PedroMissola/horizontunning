#!/usr/bin/env node
/**
 * Suíte automatizada de verificação da Onda 2 (Next.js App Router + SEO + Consent Mode v2 + Auth UI).
 *
 * Uso:
 *   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5439/horizontunning node scripts/test-onda2.mjs
 */

import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const DATABASE_URL = process.env.DATABASE_URL;
const EXTERNAL_BASE = process.env.TEST_BASE_URL ? process.env.TEST_BASE_URL.replace(/\/+$/, '') : null;

if (!EXTERNAL_BASE && !DATABASE_URL) {
    console.error('Defina DATABASE_URL para executar scripts/test-onda2.mjs.');
    process.exit(1);
}

const TEST_PORT = Number(process.env.TEST_PORT || 3420);
const baseUrl = EXTERNAL_BASE || `http://127.0.0.1:${TEST_PORT}`;

let passed = 0;
let failed = 0;
let serverProc = null;

function check(name, cond, detail = '') {
    if (cond) {
        passed += 1;
        console.log(`PASS  ${name}${detail ? ` (${detail})` : ''}`);
    } else {
        failed += 1;
        console.log(`FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
    }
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
    throw new Error('Servidor Next+Express não respondeu em /health.');
}

async function run() {
    try {
        if (!EXTERNAL_BASE) {
            const env = {
                ...process.env,
                NODE_ENV: 'production',
                PORT: String(TEST_PORT),
                HOST: '127.0.0.1',
                LOG_LEVEL: 'error',
                DATABASE_URL,
                BETTER_AUTH_SECRET: crypto.randomBytes(36).toString('base64url'),
                BETTER_AUTH_URL: baseUrl,
                APP_URL: baseUrl,
                PUBLIC_BASE_URL: baseUrl,
                NEXT_PUBLIC_SITE_URL: baseUrl,
                NEXT_PUBLIC_GA_ID: 'G-TEST123456',
                NEXT_PUBLIC_ADSENSE_CLIENT: 'ca-pub-0000000000000000',
                TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
                TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA'
            };

            serverProc = spawn('node', ['server.js'], {
                env,
                stdio: ['ignore', 'pipe', 'pipe']
            });
            serverProc.stderr.on('data', (chunk) => {
                process.stderr.write(chunk);
            });

            await waitForHealth(baseUrl);
        }

        // 1. Catálogo API para obter um slug real
        const catApi = await fetch(`${baseUrl}/api/v1/catalog/cars?page=1&limit=1`);
        const catJson = await catApi.json();
        const realSlug = catJson?.data?.[0]?.slug;
        check('API catálogo retorna slug real', catApi.status === 200 && Boolean(realSlug), realSlug);

        // 2. Páginas públicas -> HTTP 200
        const publicRoutes = [
            '/',
            '/cars',
            `/cars/${realSlug}`,
            '/privacidade',
            '/termos',
            '/login'
        ];
        const htmlMap = new Map();
        for (const route of publicRoutes) {
            const res = await fetch(`${baseUrl}${route}`);
            const text = await res.text();
            htmlMap.set(route, text);
            check(`GET ${route} retorna 200`, res.status === 200, `status=${res.status}`);
        }

        // 3. Slug inexistente -> HTTP 404 real
        const notFoundRes = await fetch(`${baseUrl}/cars/carro-inexistente-xyz`);
        check('GET /cars/carro-inexistente-xyz retorna 404', notFoundRes.status === 404, `status=${notFoundRes.status}`);

        // 4. Rotas privadas sem sessão -> redirecionam para /login
        for (const privRoute of ['/workbench', '/garage', '/profile']) {
            const res = await fetch(`${baseUrl}${privRoute}`, { redirect: 'manual' });
            const loc = res.headers.get('location') || '';
            check(
                `GET ${privRoute} sem sessão redireciona para /login`,
                (res.status === 307 || res.status === 302) && loc.includes('/login'),
                `status=${res.status} location=${loc}`
            );
        }

        // 5. Redirects legados -> 301
        const legacyRes = await fetch(`${baseUrl}/bancada`, { redirect: 'manual' });
        check('GET /bancada redireciona 301 para /workbench', legacyRes.status === 301 && (legacyRes.headers.get('location') || '').includes('/workbench'));

        // 6. robots.txt e sitemap.xml
        const robotsRes = await fetch(`${baseUrl}/robots.txt`);
        const robotsText = await robotsRes.text();
        check('GET /robots.txt retorna 200', robotsRes.status === 200);
        check('robots.txt contém Disallow: /api/', robotsText.includes('Disallow: /api/'));
        check('robots.txt contém Disallow: /login', robotsText.includes('Disallow: /login'));
        check('robots.txt contém Disallow: /workbench', robotsText.includes('Disallow: /workbench'));
        check('robots.txt contém Disallow: /garage', robotsText.includes('Disallow: /garage'));
        check('robots.txt contém Disallow: /profile', robotsText.includes('Disallow: /profile'));

        const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
        const sitemapText = await sitemapRes.text();
        check('GET /sitemap.xml retorna 200', sitemapRes.status === 200);
        check('sitemap.xml é XML válido contendo /cars/', sitemapText.includes('<urlset') && sitemapText.includes('/cars/'));

        // 7. Consent Mode v2 + Zero Ads/GA4 em /login e pré-aceite em /
        const loginHtml = htmlMap.get('/login') || '';
        check('/login contém noindex', /noindex/i.test(loginHtml));
        check('/login NÃO contém script adsbygoogle', !loginHtml.includes('adsbygoogle'));
        check('/login NÃO contém script gtag', !loginHtml.includes('gtag(') && !loginHtml.includes('googletagmanager.com/gtag/js'));

        const homeHtml = htmlMap.get('/') || '';
        check('/ contém SkipLink (#main-content)', homeHtml.includes('href="#main-content"'));
        check(
            '/ contém Consent Mode v2 inicializado em denied',
            homeHtml.includes("consent', 'default'")
            && homeHtml.includes("ad_storage: 'denied'")
            && homeHtml.includes("analytics_storage: 'denied'")
            && homeHtml.includes("ad_user_data: 'denied'")
            && homeHtml.includes("ad_personalization: 'denied'")
        );
        check(
            '/ NÃO carrega gtag/js nem adsbygoogle.js no HTML inicial pré-aceite',
            !homeHtml.includes('googletagmanager.com/gtag/js')
            && !homeHtml.includes('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js')
        );
        check('/ contém JSON-LD WebSite', homeHtml.includes('"@type":"WebSite"') || homeHtml.includes('"@type": "WebSite"'));

        const detailHtml = htmlMap.get(`/cars/${realSlug}`) || '';
        check('/cars/[slug] contém JSON-LD BreadcrumbList', detailHtml.includes('BreadcrumbList'));

        // 8. Favicons preservados em public/assets/favicon/
        const favRes = await fetch(`${baseUrl}/assets/favicon/favicon-32x32.png`);
        check('GET /assets/favicon/favicon-32x32.png retorna 200', favRes.status === 200);

        // 9. /health e medição de RSS após navegar nas páginas públicas (modo produção)
        const healthRes = await fetch(`${baseUrl}/health`);
        const healthJson = await healthRes.json();
        check(
            'GET /health (produção com Next.js) ok, db up e rssMb medido',
            healthRes.status === 200 && healthJson.status === 'ok' && healthJson.db === 'up' && healthJson.rssMb > 0,
            `rssMb=${healthJson.rssMb}`
        );

        // 10. Graceful shutdown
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
            check('Graceful shutdown (Next + Express + PG) sai com código 0', exitCode === 0, `exitCode=${exitCode}`);
        }
    } finally {
        if (serverProc && serverProc.exitCode === null) {
            serverProc.kill('SIGKILL');
        }
    }
}

run()
    .catch((err) => {
        failed += 1;
        console.error('FATAL:', err && err.stack ? err.stack : err);
    })
    .finally(() => {
        console.log(`\nResumo Onda 2: ${passed} OK, ${failed} falha(s).`);
        process.exit(failed > 0 ? 1 : 0);
    });
