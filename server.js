'use strict';

require('dotenv').config({ quiet: true });

/**
 * Horizon Tuning — monólito modular Express 5 + Next.js App Router (processo e porta únicos).
 *
 * Ordem crítica de middlewares:
 *  1. Headers defensivos (helmet + Permissions-Policy), compression, pino-http
 *  2. GET /health (no-store)
 *  3. /api/auth/*splat (Better Auth) ANTES de qualquer express.json()
 *  4. /api/v1/* (cada router aplica seu próprio rate limiter, auth/RBAC e express.json({ limit: '1mb' }))
 *  5. /api/brand-logo* + 404 JSON para /api/*splat desconhecidos
 *  6. Redirecionamentos 301 de URLs legadas -> novas rotas App Router
 *  7. Next.js request handler como fallback final (app.use, compatível com Express 5)
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const compression = require('compression');
const next = require('next');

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
const brandLogoController = require('./src/controllers/brandLogoController');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const SHUTDOWN_TIMEOUT_MS = 10000;
const SKIP_NEXT = process.env.SKIP_NEXT === '1';

const app = express();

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

// 5. Logos vetoriais de montadoras e 404 JSON para rotas /api/* inexistentes
app.get('/api/brand-logo/raw/:brand', brandLogoController.servirSvgBruto);
app.get('/api/brand-logo', brandLogoController.buscarLogo);
app.get('/api/brand-logo/:brand', brandLogoController.buscarLogo);

app.all('/api/*splat', (_req, res) => {
    return res.status(404).json({
        ok: false,
        code: 'NOT_FOUND',
        erro: 'Endereço não encontrado ou rota inexistente.',
        message: 'Endereço não encontrado ou rota inexistente.'
    });
});

// 6. Redirecionamentos 301 de rotas legadas
app.get('/landing', (_req, res) => res.redirect(301, '/'));
app.get(['/bancada', '/bancada/', '/setup', '/setup.html', '/tuning.html'], (_req, res) => res.redirect(301, '/workbench'));
app.get('/garage.html', (_req, res) => res.redirect(301, '/garage'));
app.get('/login.html', (_req, res) => res.redirect(301, '/login'));

let httpServer = null;
let nextApp = null;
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
        if (nextApp && typeof nextApp.close === 'function') {
            await nextApp.close().catch(() => {});
            logger.info({ component: 'next' }, 'next_closed');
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

    if (!SKIP_NEXT) {
        const hasBuild = fs.existsSync(path.join(__dirname, '.next', 'BUILD_ID'));
        const nextDev = process.env.NODE_ENV === 'development'
            || (process.env.NODE_ENV !== 'production' && !hasBuild);

        nextApp = next({
            dev: nextDev,
            dir: __dirname,
            quiet: true
        });
        const origLog = console.log;
        const origInfo = console.info;
        const routeNextLog = (...args) => {
            const raw = args.map((a) => (typeof a === 'string' ? a : String(a))).join(' ');
            const cleaned = raw.replace(/\x1b\[[0-9;]*m/g, '').replace(/^[^\x20-\x7E]+/, '').trim();
            if (cleaned) logger.info({ component: 'next' }, cleaned);
        };
        console.log = routeNextLog;
        console.info = routeNextLog;
        try {
            await nextApp.prepare();
        } finally {
            console.log = origLog;
            console.info = origInfo;
        }
        const handle = nextApp.getRequestHandler();

        logger.info({ component: 'next', dev: nextDev, hasBuild }, 'next_ready');

        // Express 5: fallback via app.use (nunca app.all('*'))
        app.use((req, res) => {
            req.headers['x-ht-pathname'] = req.path || '/';
            return handle(req, res);
        });
    } else {
        app.use((_req, res) => {
            return res.status(404).json({
                ok: false,
                code: 'NOT_FOUND',
                message: 'Frontend Next.js desabilitado neste processo (SKIP_NEXT=1).'
            });
        });
    }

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

iniciar().catch((erro) => {
    logger.error({ component: 'server', err: erro && erro.message ? erro.message : String(erro) }, 'server_boot_failed');
    process.exit(1);
});
