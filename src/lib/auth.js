'use strict';

/**
 * Autenticação própria do Horizon Tunning (Better Auth + PostgreSQL + Resend).
 *
 * - Sem login social/terceiros.
 * - Sessões, verificações e rate limit exclusivamente no PostgreSQL.
 * - Plugins: username, emailOTP (6 dígitos por e-mail) e captcha (Cloudflare Turnstile).
 * - RBAC: campo role ("user" | "admin") com input: false (impede auto-promoção no sign-up).
 *   Contas presentes em ADMIN_EMAILS são promovidas automaticamente para "admin".
 */

const { pool, query } = require('../shared/db');
const { logger } = require('../shared/logger');
const { enviarCodigoEmail } = require('./email');

const APP_URL_PADRAO = 'https://horizontunning.squareweb.app';

let auth = null;
let handlerNode = null;
let fromNodeHeaders = null;
let inicializacao = null;

function urlApp() {
    return (process.env.APP_URL || APP_URL_PADRAO).replace(/\/+$/, '');
}

function urlBase() {
    return (process.env.BETTER_AUTH_URL || urlApp()).replace(/\/+$/, '');
}

function parseAdminEmails() {
    const bruto = process.env.ADMIN_EMAILS || '';
    const emails = bruto
        .split(',')
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean);
    return new Set(emails);
}

function opcoesAuth({ username, emailOTP, captcha }) {
    const appUrl = urlApp();
    const baseUrl = urlBase();
    const seguro = baseUrl.startsWith('https://');

    const captchaOptions = {
        provider: 'cloudflare-turnstile',
        secretKey: process.env.TURNSTILE_SECRET_KEY || '',
        endpoints: [
            '/sign-up/email',
            '/sign-in/email',
            '/sign-in/username',
            '/email-otp/send-verification-otp',
            '/email-otp/request-password-reset',
            '/forget-password/email-otp'
        ]
    };

    // Somente em testes automatizados permite redirecionar o endpoint siteverify para stub local
    if (process.env.NODE_ENV === 'test' && process.env.TURNSTILE_VERIFY_URL) {
        captchaOptions.siteVerifyURLOverride = process.env.TURNSTILE_VERIFY_URL;
    }

    return {
        appName: 'Horizon Tunning',
        baseURL: baseUrl,
        basePath: '/api/auth',
        secret: process.env.BETTER_AUTH_SECRET,
        trustedOrigins: [appUrl, baseUrl],
        database: pool,

        user: {
            additionalFields: {
                role: {
                    type: 'string',
                    required: false,
                    defaultValue: 'user',
                    input: false
                }
            }
        },

        databaseHooks: {
            user: {
                create: {
                    before: async (user) => {
                        const emailNorm = String(user.email || '').trim().toLowerCase();
                        const role = parseAdminEmails().has(emailNorm) ? 'admin' : 'user';
                        return {
                            data: {
                                ...user,
                                role
                            }
                        };
                    }
                }
            }
        },

        emailAndPassword: {
            enabled: true,
            requireEmailVerification: true,
            minPasswordLength: 8,
            maxPasswordLength: 128,
            revokeSessionsOnPasswordReset: true
        },

        session: {
            expiresIn: 60 * 60 * 24 * 7, // 7 dias
            updateAge: 60 * 60 * 24, // renova a cada 24h
            cookieCache: {
                enabled: true,
                maxAge: 300
            }
        },

        rateLimit: {
            enabled: true,
            storage: 'database',
            window: 60,
            max: 60,
            customRules: {
                '/sign-in/email': { window: 60, max: 5 },
                '/sign-in/username': { window: 60, max: 5 },
                '/sign-up/email': { window: 300, max: 5 },
                '/email-otp/send-verification-otp': { window: 300, max: 3 },
                '/email-otp/verify-email': { window: 300, max: 10 },
                '/email-otp/request-password-reset': { window: 300, max: 3 },
                '/forget-password/email-otp': { window: 300, max: 3 },
                '/email-otp/reset-password': { window: 300, max: 5 },
                '/is-username-available': { window: 60, max: 30 }
            }
        },

        advanced: {
            defaultCookieAttributes: {
                httpOnly: true,
                sameSite: 'lax',
                secure: seguro
            }
        },

        plugins: [
            username({
                minUsernameLength: 3,
                maxUsernameLength: 30,
                usernameValidator: (valor) => /^[a-zA-Z0-9_-]+$/.test(valor),
                displayUsernameValidator: (valor) => /^[a-zA-Z0-9_-]+$/.test(valor)
            }),

            emailOTP({
                otpLength: 6,
                expiresIn: 600,
                allowedAttempts: 5,
                overrideDefaultEmailVerification: true,
                sendVerificationOnSignUp: true,
                storeOTP: 'hashed',
                rateLimit: { window: 300, max: 3 },
                sendVerificationOTP: async ({ email, otp, type }) => {
                    if (type !== 'email-verification' && type !== 'forget-password') return;
                    enviarCodigoEmail({ para: email, codigo: otp, tipo: type }).catch((erro) => {
                        logger.error({ component: 'auth', err: erro.message }, 'otp_email_dispatch_failed');
                    });
                }
            }),

            captcha(captchaOptions)
        ]
    };
}

/**
 * Promove de forma idempotente contas pré-existentes cujos e-mails estejam em ADMIN_EMAILS.
 */
async function sincronizarAdminEmails() {
    const admins = [...parseAdminEmails()];
    if (admins.length === 0) return 0;

    try {
        const res = await query(
            `UPDATE "user" SET role = 'admin' WHERE LOWER(email) = ANY($1::text[]) AND COALESCE(role, 'user') <> 'admin'`,
            [admins]
        );
        if (res.rowCount > 0) {
            logger.info({ component: 'auth', promoted: res.rowCount }, 'admin_emails_synced');
        }
        return res.rowCount || 0;
    } catch (erro) {
        logger.warn({ component: 'auth', err: erro.message }, 'admin_emails_sync_failed');
        return 0;
    }
}

/**
 * Inicializa o Better Auth e aplica o schema no PostgreSQL (idempotente).
 */
async function iniciarAuth() {
    if (auth) return auth;
    if (inicializacao) return inicializacao;

    inicializacao = (async () => {
        const segredo = process.env.BETTER_AUTH_SECRET;
        if (!segredo || segredo.length < 32) {
            throw new Error('BETTER_AUTH_SECRET ausente ou com menos de 32 caracteres.');
        }

        const { betterAuth } = await import('better-auth');
        const { username, emailOTP, captcha } = await import('better-auth/plugins');
        const { toNodeHandler, fromNodeHeaders: extrairCabecalhos } = await import('better-auth/node');
        const { getMigrations } = await import('better-auth/db/migration');

        const plugins = { username, emailOTP, captcha };
        const opcoes = opcoesAuth(plugins);
        auth = betterAuth(opcoes);
        handlerNode = toNodeHandler(auth);
        fromNodeHeaders = extrairCabecalhos;

        try {
            const { runMigrations } = await getMigrations(opcoesAuth(plugins));
            await runMigrations();
            logger.info({ component: 'auth' }, 'better_auth_schema_ready');
        } catch (erro) {
            logger.error({ component: 'auth', err: erro.message }, 'better_auth_migration_failed');
        }

        await sincronizarAdminEmails();

        return auth;
    })().catch((erro) => {
        inicializacao = null;
        throw erro;
    });

    return inicializacao;
}

function obterHandlerAuth() {
    return handlerNode;
}

async function obterSessao(req) {
    if (!auth) await iniciarAuth();
    const cabecalhos = fromNodeHeaders(req.headers);
    return auth.api.getSession({ headers: cabecalhos });
}

module.exports = {
    iniciarAuth,
    obterHandlerAuth,
    obterSessao,
    urlApp,
    urlBase,
    parseAdminEmails,
    sincronizarAdminEmails
};
