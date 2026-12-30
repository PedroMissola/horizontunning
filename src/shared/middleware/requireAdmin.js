'use strict';

/**
 * Middleware de autorização RBAC exclusivo para administradores.
 * Deve ser aplicado sempre após requireAuth.
 */

function requireAdmin(req, res, next) {
    if (!req.user) {
        return res.status(401).json({
            ok: false,
            code: 'UNAUTHORIZED',
            message: 'Não autenticado. Faça login para continuar.'
        });
    }

    if (req.user.role !== 'admin') {
        return res.status(403).json({
            ok: false,
            code: 'FORBIDDEN_ADMIN_ONLY',
            message: 'Acesso restrito a administradores.'
        });
    }

    return next();
}

module.exports = { requireAdmin };
