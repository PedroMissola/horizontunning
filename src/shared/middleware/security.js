'use strict';

const helmet = require('helmet');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

function createHelmetMiddleware() {
    return helmet({
        frameguard: { action: 'sameorigin' },
        referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
        crossOriginEmbedderPolicy: false,
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: [
                    "'self'",
                    "'unsafe-inline'",
                    "'unsafe-eval'",
                    'https://challenges.cloudflare.com',
                    'https://cdn.tailwindcss.com',
                    'https://unpkg.com',
                    'https://cdn.jsdelivr.net'
                ],
                scriptSrcAttr: ["'unsafe-inline'"],
                styleSrc: [
                    "'self'",
                    "'unsafe-inline'",
                    'https://fonts.googleapis.com'
                ],
                fontSrc: [
                    "'self'",
                    'data:',
                    'https://fonts.gstatic.com'
                ],
                imgSrc: [
                    "'self'",
                    'data:',
                    'https://cdn.simpleicons.org'
                ],
                connectSrc: [
                    "'self'",
                    'https://challenges.cloudflare.com'
                ],
                frameSrc: [
                    "'self'",
                    'https://challenges.cloudflare.com'
                ],
                objectSrc: ["'none'"],
                baseUri: ["'self'"],
                formAction: ["'self'"]
            }
        }
    });
}

function permissionsPolicyMiddleware(_req, res, next) {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
}

function createTierLimiter({ windowMs = 60 * 1000, limit, code = 'RATE_LIMIT_EXCEEDED', message }) {
    return rateLimit({
        windowMs,
        limit,
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator(req) {
            if (req.user && req.user.id) return `user:${req.user.id}`;
            return ipKeyGenerator(req.ip || req.socket.remoteAddress || '127.0.0.1');
        },
        handler(_req, res) {
            res.status(429).json({
                ok: false,
                code,
                message: message || 'Limite de requisições excedido. Tente novamente em instantes.'
            });
        }
    });
}

const catalogLimiter = createTierLimiter({
    windowMs: 60 * 1000,
    limit: 120,
    message: 'Limite de consultas ao catálogo excedido. Aguarde alguns segundos.'
});

const garageLimiter = createTierLimiter({
    windowMs: 60 * 1000,
    limit: 100,
    message: 'Limite de operações na garagem excedido. Aguarde alguns segundos.'
});

const tunerLimiter = createTierLimiter({
    windowMs: 60 * 1000,
    limit: 60,
    message: 'Limite de cálculos do motor excedido. Aguarde alguns segundos.'
});

const agentLimiter = createTierLimiter({
    windowMs: 60 * 1000,
    limit: 15,
    message: 'Limite de chamadas ao agente excedido. Aguarde alguns segundos.'
});

module.exports = {
    createHelmetMiddleware,
    permissionsPolicyMiddleware,
    createTierLimiter,
    catalogLimiter,
    garageLimiter,
    tunerLimiter,
    agentLimiter
};
