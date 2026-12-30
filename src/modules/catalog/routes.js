'use strict';

const express = require('express');
const { z } = require('zod');
const { catalogLimiter } = require('../../shared/middleware/security');
const { validateQuery, validateParams } = require('../../shared/validate');
const { listCatalogCars, getCatalogCarBySlug } = require('./service');
const { logger } = require('../../shared/logger');

const router = express.Router();

const listCatalogQuerySchema = z.object({
    page: z.coerce.number().int().min(1).max(10000).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(20),
    q: z.string().trim().max(100).optional(),
    make: z.string().trim().max(80).optional(),
    drivetrain: z.enum(['AWD', 'RWD', 'FWD', 'awd', 'rwd', 'fwd']).optional(),
    class: z.enum(['D', 'C', 'B', 'A', 'S1', 'S2', 'R', 'X', 'd', 'c', 'b', 'a', 's1', 's2', 'r', 'x']).optional()
}).strict();

const slugParamSchema = z.object({
    slug: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,160}$/, 'Slug inválido.')
}).strict();

router.use(catalogLimiter);

router.get('/cars', validateQuery(listCatalogQuerySchema), async (req, res) => {
    try {
        const result = await listCatalogCars(req.validatedQuery);
        res.setHeader('X-Cache', result.meta.cache === 'hit' ? 'HIT' : 'MISS');
        res.setHeader('Cache-Control', 'public, max-age=300');
        return res.status(200).json({ ok: true, ...result });
    } catch (erro) {
        logger.error({ component: 'catalog', err: erro.message }, 'catalog_list_failed');
        return res.status(500).json({
            ok: false,
            code: 'CATALOG_ERROR',
            message: 'Erro ao consultar o catálogo de veículos.'
        });
    }
});

router.get('/cars/:slug', validateParams(slugParamSchema), async (req, res) => {
    try {
        const result = await getCatalogCarBySlug(req.validatedParams.slug);
        if (!result) {
            return res.status(404).json({
                ok: false,
                code: 'CAR_NOT_FOUND',
                message: 'Veículo não encontrado no catálogo.'
            });
        }
        res.setHeader('X-Cache', result.meta.cache === 'hit' ? 'HIT' : 'MISS');
        res.setHeader('Cache-Control', 'public, max-age=300');
        return res.status(200).json({ ok: true, ...result });
    } catch (erro) {
        logger.error({ component: 'catalog', err: erro.message }, 'catalog_detail_failed');
        return res.status(500).json({
            ok: false,
            code: 'CATALOG_ERROR',
            message: 'Erro ao consultar a ficha do veículo.'
        });
    }
});

module.exports = router;
