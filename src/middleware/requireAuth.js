'use strict';

/**
 * Middleware de proteção de rotas autenticadas.
 *
 * Valida a sessão do Better Auth (cookie assinado) e anexa:
 *   req.user     -> { id, email, name, username, displayUsername, emailVerified, image, createdAt }
 *   req.session  -> { id, expiresAt, ... }
 *
 * Sem sessão válida responde 401.
 */

const { obterSessao } = require('../lib/auth');

async function requireAuth(req, res, next) {
    try {
        const sessao = await obterSessao(req);
        if (!sessao || !sessao.user || !sessao.session) {
            res.status(401).json({ erro: 'Não autenticado. Faça login para continuar.' });
            return;
        }
        req.user = sessao.user;
        req.session = sessao.session;
        next();
    } catch (erro) {
        console.error('[auth] Falha ao validar a sessão:', erro && erro.message ? erro.message : String(erro));
        res.status(500).json({ erro: 'Falha ao validar a sessão.' });
    }
}

module.exports = { requireAuth };
