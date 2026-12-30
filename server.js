'use strict';

require('dotenv').config({ quiet: true });

/**
 * Horizon Tuning — monólito modular Express 5 (processo e porta únicos).
 *
 * Ordem crítica de middlewares:
 *  1. Headers defensivos (helmet + Permissions-Policy), compression, pino-http
 *  2. GET /health (no-store)
 *  3. /api/auth/*splat (Better Auth) ANTES de qualquer express.json()
 *  4. /api/v1/* (cada router aplica seu próprio rate limiter, auth/RBAC e express.json({ limit: '1mb' }))
 *  5. Ativos provisórios de public/, SEO e brand-logo até a migração Next.js (Onda 2)
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const compression = require('compression');

const { logger, createHttpLogger } = require('./src/shared/logger');
const {
    initDatabase,
    garantirChavesEstrangeirasUsuario,
    checkDatabaseHealth,
    closeDatabase
} = require('./src/shared/db');
const { createHelmetMiddleware, permissionsPolicyMiddleware } = require('./src/shared/middleware/security');
const { iniciarAuth } = require('./src/lib/auth');
const { mountAuthRoutes } = require('./src/modules/auth/routes');
const catalogRouter = require('./src/modules/catalog/routes');
const garageRouter = require('./src/modules/garage/routes');
const tunerRouter = require('./src/modules/tuner/routes');
const agentRouter = require('./src/modules/agent/routes');
const adminRouter = require('./src/modules/agent/adminRoutes');
const {
    gerarBlocoSeo,
    gerarRobotsTxt,
    gerarSitemapXml,
    ROTA_PARA_VISAO
} = require('./src/seo/paginas');
const brandLogoController = require('./src/controllers/brandLogoController');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const SHUTDOWN_TIMEOUT_MS = 10000;

const app = express();
const pastaPublica = path.resolve(__dirname, 'public');

app.disable('x-powered-by');
app.set('trust proxy', 1);

// 1. Segurança, compressão e observabilidade JSON (Pino)
app.use(createHelmetMiddleware());
app.use(permissionsPolicyMiddleware);
app.use(compression());
app.use(createHttpLogger());

// 2. Healthcheck (sempre no-store)
app.get('/health', async (_req, res) => {
    const dbUp = await checkDatabaseHealth();
    const rssMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(2));
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    return res.status(200).json({
        status: 'ok',
        db: dbUp ? 'up' : 'down',
        rssMb,
        uptimeSec: Math.round(process.uptime())
    });
});

// 3. Autenticação (Better Auth) — OBRIGATÓRIO antes de qualquer express.json()
mountAuthRoutes(app);

// 4. API modular v1 (express.json({ limit: '1mb' }) aplicado apenas dentro de cada router)
app.use('/api/v1/catalog', catalogRouter);
app.use('/api/v1/garage', garageRouter);
app.use('/api/v1/tuner', tunerRouter);
app.use('/api/v1/agent', agentRouter);
app.use('/api/v1/admin', adminRouter);

// 5. Rotas provisórias de frontend/SEO/brand-logo até a Onda 2 (Next.js)
app.get('/api/brand-logo/raw/:brand', brandLogoController.servirSvgBruto);
app.get('/api/brand-logo', brandLogoController.buscarLogo);
app.get('/api/brand-logo/:brand', brandLogoController.buscarLogo);

app.get('/robots.txt', (_req, res) => {
    res.type('text/plain; charset=utf-8').send(gerarRobotsTxt());
});

app.get('/sitemap.xml', (_req, res) => {
    const xml = gerarSitemapXml();
    if (!xml) {
        return res.status(404).type('text/plain; charset=utf-8')
            .send('Sitemap indisponível: PUBLIC_BASE_URL não configurada no ambiente de publicação.');
    }
    return res.type('application/xml; charset=utf-8').send(xml);
});

function renderizarIndexComSeo(visao, res) {
    const indexHtmlPath = path.join(pastaPublica, 'index.html');
    fs.readFile(indexHtmlPath, 'utf8', (err, html) => {
        if (err) {
            return res.status(500).send('Erro ao carregar página principal.');
        }
        const blocoSeo = gerarBlocoSeo(visao);
        const htmlComSeo = html.replace(
            /<!-- SEO_TAGS_INICIO -->[\s\S]*?<!-- SEO_TAGS_FIM -->/,
            `<!-- SEO_TAGS_INICIO -->\n    ${blocoSeo}\n    <!-- SEO_TAGS_FIM -->`
        );
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        return res.send(htmlComSeo);
    });
}

app.get('/', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(pastaPublica, 'landing.html'));
});

app.get('/landing', (_req, res) => res.redirect(301, '/'));
app.get(['/setup.html', '/setup'], (_req, res) => res.redirect(301, '/bancada?visao=tuning'));

app.get(['/bancada', '/bancada/'], (req, res) => {
    const visaoQuery = req.query.visao;
    const visao = (visaoQuery && ['cockpit', 'tuning', 'auditoria', 'garagem', 'agente'].includes(visaoQuery))
        ? visaoQuery
        : 'cockpit';
    renderizarIndexComSeo(visao, res);
});

const secoesHtml = ['/audit_dashboard.html', '/garage.html', '/agent_config.html', '/tuning.html'];
secoesHtml.forEach((rotaHtml) => {
    app.get(rotaHtml, (_req, res) => {
        const visao = ROTA_PARA_VISAO[rotaHtml] || 'cockpit';
        renderizarIndexComSeo(visao, res);
    });
});

app.get(['/login', '/login.html'], (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(pastaPublica, 'login.html'));
});

app.use(express.static(pastaPublica, {
    maxAge: '1d',
    etag: true,
    index: false
}));

// 6. 404 e handler global de erros (sem vazamento de stack)
app.use((_req, res) => {
    return res.status(404).json({
        ok: false,
        code: 'NOT_FOUND',
        erro: 'Endereço não encontrado ou rota inexistente.',
        message: 'Endereço não encontrado ou rota inexistente.'
    });
});

app.use((erro, _req, res, _next) => {
    logger.error(
        { component: 'server', err: erro && erro.message ? erro.message : String(erro) },
        'unhandled_express_error'
    );
    if (res.headersSent) return;
    return res.status(500).json({
        ok: false,
        code: 'INTERNAL_ERROR',
        erro: 'Ocorreu um erro interno no servidor.',
        message: 'Ocorreu um erro interno no servidor.'
    });
});

let httpServer = null;
let shuttingDown = false;

async function gracefulShutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ component: 'server', signal }, 'shutdown_started');

    const forceTimer = setTimeout(() => {
        logger.error({ component: 'server', timeoutMs: SHUTDOWN_TIMEOUT_MS }, 'shutdown_forced_exit');
        process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    try {
        if (httpServer) {
            await new Promise((resolve) => {
                httpServer.close(() => resolve());
            });
            logger.info({ component: 'server' }, 'http_server_closed');
        }
        await closeDatabase();
        clearTimeout(forceTimer);
        logger.info({ component: 'server' }, 'shutdown_complete');
        process.exit(0);
    } catch (erro) {
        logger.error({ component: 'server', err: erro.message }, 'shutdown_error');
        clearTimeout(forceTimer);
        process.exit(1);
    }
}

async function iniciar() {
    try {
        await initDatabase();
    } catch (erro) {
        logger.error({ component: 'server', err: erro.message }, 'db_unavailable_at_boot');
    }

    try {
        await iniciarAuth();
        await garantirChavesEstrangeirasUsuario();
        logger.info({ component: 'server' }, 'auth_initialized');
    } catch (erro) {
        logger.error({ component: 'server', err: erro.message }, 'auth_unavailable_at_boot');
    }

    httpServer = app.listen(PORT, HOST, () => {
        const rssMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(2));
        logger.info({ component: 'server', host: HOST, port: PORT, rssMb }, 'server_listening');
    });

    httpServer.on('error', (erro) => {
        logger.error({ component: 'server', port: PORT, err: erro.message }, 'server_listen_failed');
        process.exit(1);
    });
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

iniciar();
