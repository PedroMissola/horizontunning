'use strict';

/**
 * Autenticação própria do Horizon Tunning (Better Auth + PostgreSQL + Resend).
 *
 * - Sem login social/terceiros.
 * - Sessões, verificações e rate limit ficam exclusivamente no PostgreSQL
 *   (pool compartilhado de src/database/db.js), sem Redis.
 * - Plugins: username (username público único, case-insensitive),
 *   emailOTP (código de 6 dígitos por e-mail) e captcha (Cloudflare Turnstile).
 *
 * O better-auth é ESM puro, então é carregado por import() dinâmico a partir
 * deste módulo CommonJS. `iniciarAuth()` deve ser chamado no boot (server.js)
 * e aplica o schema das tabelas no PostgreSQL (idempotente).
 */

const { pool } = require('../database/db');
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

function opcoesAuth({ username, emailOTP, captcha }) {
    const appUrl = urlApp();
    const baseUrl = urlBase();
    const seguro = baseUrl.startsWith('https://');

    return {
        appName: 'Horizon Tunning',
        baseURL: baseUrl,
        basePath: '/api/auth',
        secret: process.env.BETTER_AUTH_SECRET,
        trustedOrigins: [appUrl, baseUrl],
        database: pool,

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
                usernameValidator: valor => /^[a-zA-Z0-9_-]+$/.test(valor),
                displayUsernameValidator: valor => /^[a-zA-Z0-9_-]+$/.test(valor)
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
                    // Não aguarda o envio: a resposta não revela se o e-mail existe
                    // nem depende da latência do Resend.
                    enviarCodigoEmail({ para: email, codigo: otp, tipo }).catch(erro => {
                        console.error('[auth] Falha ao disparar e-mail de código:', erro.message);
                    });
                }
            }),

            captcha({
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
            })
        ]
    };
}

/**
 * Inicializa o Better Auth e aplica o schema no PostgreSQL (idempotente).
 * Pode ser chamada várias vezes: devolve sempre a mesma instância.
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
            console.log('[auth] Schema do Better Auth verificado/aplicado no PostgreSQL.');
        } catch (erro) {
            console.error('[auth] Falha ao aplicar o schema do Better Auth:', erro.message);
        }

        return auth;
    })().catch(erro => {
        inicializacao = null;
        throw erro;
    });

    return inicializacao;
}

/** Handler Node (req, res) do Better Auth, ou null enquanto não inicializado. */
function obterHandlerAuth() {
    return handlerNode;
}

/** Lê a sessão atual a partir da requisição Express. */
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
    urlBase
};
