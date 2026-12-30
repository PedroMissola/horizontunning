'use strict';

const { iniciarAuth, obterHandlerAuth, urlApp, urlBase } = require('../../lib/auth');
const { requireAuth } = require('../../shared/middleware/requireAuth');
const { logger } = require('../../shared/logger');

function origensPermitidas() {
    return [urlApp(), urlBase()]
        .map((origem) => String(origem || '').replace(/\/+$/, ''))
        .filter(Boolean);
}

function corsAuth(req, res, next) {
    const origem = req.headers.origin;
    if (origem && origensPermitidas().includes(String(origem).replace(/\/+$/, ''))) {
        res.setHeader('Access-Control-Allow-Origin', origem);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-captcha-response');
        res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') return res.status(204).end();
    return next();
}

/**
 * Monta as rotas de autenticação no app Express ANTES de qualquer express.json().
 * O handler do Better Auth lê o corpo bruto da requisição.
 */
function mountAuthRoutes(app) {
    app.get('/api/public-config', (_req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        res.json({ turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || '' });
    });

    app.all('/api/auth/*splat', corsAuth, async (req, res) => {
        try {
            await iniciarAuth();
            const handler = obterHandlerAuth();
            if (!handler) {
                return res.status(503).json({
                    ok: false,
                    code: 'AUTH_UNAVAILABLE',
                    erro: 'Serviço de autenticação indisponível.',
                    message: 'Serviço de autenticação indisponível.'
                });
            }
            return await handler(req, res);
        } catch (erro) {
            logger.error(
                { component: 'auth', err: erro && erro.message ? erro.message : String(erro) },
                'auth_request_failed'
            );
            if (!res.headersSent) {
                return res.status(500).json({
                    ok: false,
                    code: 'AUTH_INTERNAL_ERROR',
                    erro: 'Falha ao processar a autenticação.',
                    message: 'Falha ao processar a autenticação.'
                });
            }
        }
    });

    app.get('/api/me', corsAuth, requireAuth, (req, res) => {
        const {
            id,
            email,
            name,
            username,
            displayUsername,
            emailVerified,
            image,
            role,
            createdAt
        } = req.user;
        res.setHeader('Cache-Control', 'no-store');
        res.json({
            user: {
                id,
                email,
                name,
                username,
                displayUsername,
                emailVerified,
                image,
                role: role === 'admin' ? 'admin' : 'user',
                createdAt
            },
            session: {
                id: req.session.id,
                expiresAt: req.session.expiresAt
            }
        });
    });
}

module.exports = { mountAuthRoutes, corsAuth };
