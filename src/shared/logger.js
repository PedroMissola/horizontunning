'use strict';

const pino = require('pino');
const pinoHttp = require('pino-http');

const REDACT_PATHS = [
    'req.headers.authorization',
    'req.headers.cookie',
    'req.headers["x-captcha-response"]',
    'req.headers["x-api-key"]',
    'res.headers["set-cookie"]',
    '*.password',
    '*.senha',
    '*.token',
    '*.otp',
    '*.apiKey',
    '*.geminiApiKey',
    '*.apiKeyOverride',
    '*.secret',
    '*.authorization',
    '*.cookie',
    'password',
    'senha',
    'token',
    'otp',
    'apiKey',
    'geminiApiKey',
    'apiKeyOverride',
    'secret'
];

const logger = pino({
    level: process.env.LOG_LEVEL || 'info',
    base: { service: 'horizontunning' },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
        level(label) {
            return { level: label };
        }
    },
    redact: {
        paths: REDACT_PATHS,
        censor: '[REDACTED]'
    }
});

function createHttpLogger() {
    return pinoHttp({
        logger,
        autoLogging: {
            ignore(req) {
                const url = req.url || '';
                return url === '/health' || url.startsWith('/health?');
            }
        },
        serializers: {
            req(req) {
                return {
                    id: req.id,
                    method: req.method,
                    url: req.url,
                    remoteAddress: req.remoteAddress,
                    headers: {
                        host: req.headers ? req.headers.host : undefined,
                        'user-agent': req.headers ? req.headers['user-agent'] : undefined,
                        authorization: req.headers && req.headers.authorization ? '[REDACTED]' : undefined,
                        cookie: req.headers && req.headers.cookie ? '[REDACTED]' : undefined,
                        'x-captcha-response': req.headers && req.headers['x-captcha-response'] ? '[REDACTED]' : undefined
                    }
                };
            },
            res(res) {
                return {
                    statusCode: res.statusCode
                };
            }
        },
        customLogLevel(_req, res, err) {
            if (err || res.statusCode >= 500) return 'error';
            if (res.statusCode >= 400) return 'warn';
            return 'info';
        }
    });
}

module.exports = {
    logger,
    createHttpLogger,
    REDACT_PATHS
};
