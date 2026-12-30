'use strict';

const express = require('express');
const { iniciarImportacaoData2, statusImportacao } = require('../../database/importarData2');
const { clearCatalogCache } = require('../../shared/cache');
const { agentLimiter } = require('../../shared/middleware/security');
const { requireAuth } = require('../../shared/middleware/requireAuth');
const { requireAdmin } = require('../../shared/middleware/requireAdmin');
const { validateBody, jsonSyntaxErrorHandler } = require('../../shared/validate');
const { logger } = require('../../shared/logger');
const { adminData2ImportSchema } = require('./schemas');

const router = express.Router();

router.use(agentLimiter);
router.use(requireAuth);
router.use(requireAdmin);
router.use(express.json({ limit: '1mb' }));
router.use(jsonSyntaxErrorHandler);

router.get('/data2/status', async (_req, res) => {
    try {
        const arquivos = await statusImportacao();
        return res.status(200).json({ ok: true, data: arquivos });
    } catch (erro) {
        logger.error({ component: 'admin', err: erro.message }, 'data2_status_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao consultar status de importação.' });
    }
});

router.post('/data2/import', validateBody(adminData2ImportSchema), (req, res) => {
    try {
        const { forcar, arquivos } = req.validatedBody;
        iniciarImportacaoData2({
            forcar: Boolean(forcar),
            arquivos: arquivos || null,
            onFinish: () => {
                clearCatalogCache();
            }
        });
        return res.status(202).json({
            ok: true,
            message: 'Importação iniciada em segundo plano. Acompanhe em GET /api/v1/admin/data2/status.'
        });
    } catch (erro) {
        logger.error({ component: 'admin', err: erro.message }, 'data2_import_trigger_failed');
        return res.status(500).json({ ok: false, code: 'ADMIN_ERROR', message: 'Erro ao iniciar importação.' });
    }
});

module.exports = router;
