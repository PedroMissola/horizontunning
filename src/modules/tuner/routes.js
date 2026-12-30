'use strict';

const express = require('express');
const { calcularSetupFisico } = require('../../services/motorTunagem');
const { avaliarSetup } = require('../../services/motorTunagem/avaliacao');
const { GRUPOS, CAMPOS } = require('../../services/motorTunagem/campos');
const { validarVeiculo, normalizarCampos, rodarPipeline } = require('../../services/motorTunagem/pipeline');
const { normalizarLimites } = require('../../shared/limites');
const { tunerLimiter } = require('../../shared/middleware/security');
const { requireAuth } = require('../../shared/middleware/requireAuth');
const { validateBody, jsonSyntaxErrorHandler } = require('../../shared/validate');
const { logger } = require('../../shared/logger');
const { calculateSchema, tunerPipelineSchema, evaluateSchema } = require('./schemas');

const router = express.Router();

// Módulo exclusivamente determinístico: NUNCA importa @google/genai ou chama IA.
router.use(tunerLimiter);
router.use(requireAuth);
router.use(express.json({ limit: '1mb' }));
router.use(jsonSyntaxErrorHandler);

router.get('/fields', (_req, res) => {
    return res.status(200).json({
        ok: true,
        data: {
            grupos: GRUPOS,
            campos: CAMPOS
        }
    });
});

router.post('/calculate', validateBody(calculateSchema), (req, res) => {
    try {
        const { fichaCarro, limites, instrucaoUsuario } = req.validatedBody;
        const lim = normalizarLimites(limites);
        const resultado = calcularSetupFisico(fichaCarro, lim, instrucaoUsuario);

        return res.status(200).json({
            ok: true,
            origem: 'motor-fisico',
            modelo: 'Motor de cálculo determinístico',
            setup: resultado.setup,
            diagnostico: resultado.diagnostico,
            memoriaCalculo: resultado.formulas
        });
    } catch (erro) {
        logger.error({ component: 'tuner', err: erro.message }, 'tuner_calculate_failed');
        return res.status(500).json({
            ok: false,
            code: 'TUNER_ERROR',
            message: 'Erro ao executar o cálculo determinístico.'
        });
    }
});

router.post('/pipeline', validateBody(tunerPipelineSchema), (req, res) => {
    try {
        const { vehicle: rawVehicle, fields, limites } = req.validatedBody;
        const lim = normalizarLimites(limites);

        const validacao = validarVeiculo(rawVehicle);
        if (!validacao.ok) {
            return res.status(422).json({
                ok: false,
                code: 'VALIDATION_ERROR',
                stage: 'validacao',
                erros: validacao.erros,
                avisos: validacao.avisos
            });
        }

        const camposNorm = normalizarCampos(fields, lim);
        if (camposNorm.erros.length) {
            return res.status(422).json({
                ok: false,
                code: 'VALIDATION_ERROR',
                stage: 'validacao',
                erros: camposNorm.erros,
                avisos: validacao.avisos
            });
        }

        // Trava estrita: apenas estágio determinístico ('engine')
        const base = rodarPipeline({
            vehicle: validacao.vehicle,
            fields,
            limites: lim,
            mode: 'engine'
        });

        return res.status(200).json({
            ok: true,
            origem: 'motor-fisico',
            modelo: 'Motor de cálculo determinístico',
            stage: base.stage,
            finalValues: base.finalValues,
            engineValues: base.engineValues,
            agentValues: null,
            changelog: base.changelog,
            summary: base.summary,
            skippedFields: base.skippedFields,
            warnings: base.warnings,
            diagnostico: base.diagnostico,
            formulas: base.formulas,
            campos: base.campos,
            vehicle: validacao.vehicle,
            avisos: validacao.avisos
        });
    } catch (erro) {
        logger.error({ component: 'tuner', err: erro.message }, 'tuner_pipeline_failed');
        return res.status(500).json({
            ok: false,
            code: 'TUNER_ERROR',
            message: 'Erro ao executar o pipeline determinístico.'
        });
    }
});

router.post('/evaluate', validateBody(evaluateSchema), (req, res) => {
    try {
        const { vehicle, fichaCarro, setup, limites } = req.validatedBody;
        const dadosVeiculo = vehicle || fichaCarro || {};
        const lim = normalizarLimites(limites);
        const avaliacao = avaliarSetup(dadosVeiculo, setup, lim);

        return res.status(200).json({
            ok: true,
            origem: 'motor-fisico',
            score: avaliacao.score,
            alertas: avaliacao.alertas,
            charts: avaliacao.charts,
            diagnostico: avaliacao.diagnostico
        });
    } catch (erro) {
        logger.error({ component: 'tuner', err: erro.message }, 'tuner_evaluate_failed');
        return res.status(500).json({
            ok: false,
            code: 'TUNER_ERROR',
            message: 'Erro ao avaliar o setup.'
        });
    }
});

module.exports = router;
