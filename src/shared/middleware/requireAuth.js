'use strict';

/**
 * Middleware de autenticação (Better Auth).
 * Valida o cookie de sessão e anexa req.user (com role padrão "user") e req.session.
 * Sem sessão válida responde HTTP 401.
 */

const { obterSessao } = require('../../lib/auth');
const { logger } = require('../logger');

async function requireAuth(req, res, next) {
    try {
        const sessao = await obterSessao(req);
        if (!sessao || !sessao.user || !sessao.session) {
            return res.status(401).json({
                ok: false,
                code: 'UNAUTHORIZED',
                erro: 'Não autenticado. Faça login para continuar.',
                message: 'Não autenticado. Faça login para continuar.'
            });
        }
        req.user = {
            ...sessao.user,
            role: sessao.user.role === 'admin' ? 'admin' : 'user'
        };
        req.session = sessao.session;
        return next();
    } catch (erro) {
        logger.error(
            { component: 'auth', err: erro && erro.message ? erro.message : String(erro) },
            'session_validation_failed'
        );
        return res.status(500).json({
            ok: false,
            code: 'AUTH_CHECK_ERROR',
            erro: 'Falha ao validar a sessão.',
            message: 'Falha ao validar a sessão.'
        });
    }
}

module.exports = { requireAuth };
