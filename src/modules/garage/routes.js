'use strict';

const express = require('express');
const { query, AGORA_SQL } = require('../../shared/db');
const { DEFAULT_LIMITS, normalizarLimites } = require('../../shared/limites');
const { garageLimiter } = require('../../shared/middleware/security');
const { requireAuth } = require('../../shared/middleware/requireAuth');
const {
    validateBody,
    validateQuery,
    validateParams,
    jsonSyntaxErrorHandler
} = require('../../shared/validate');
const { logger } = require('../../shared/logger');
const {
    idParamSchema,
    createCarSchema,
    updateCarSchema,
    createSetupSchema,
    updateSetupSchema,
    listSetupsQuerySchema,
    updateUserSettingsSchema
} = require('./schemas');

const router = express.Router();

router.use(garageLimiter);
router.use(requireAuth);
router.use(express.json({ limit: '1mb' }));
router.use(jsonSyntaxErrorHandler);

function formatarCarroRow(row) {
    if (!row) return null;
    let limites = { ...DEFAULT_LIMITS };
    try {
        limites = normalizarLimites(JSON.parse(row.limitesJson || '{}'));
    } catch {
        limites = { ...DEFAULT_LIMITS };
    }
    return {
        id: row.id,
        nome: row.nome,
        descricao: row.descricao,
        potencia: row.potencia,
        unidadePotencia: row.unidadePotencia,
        torque: row.torque,
        unidadeTorque: row.unidadeTorque,
        peso: row.peso,
        pesoDianteira: row.pesoDianteira,
        cilindrada: row.cilindrada,
        transmissao: row.transmissao,
        posicaoMotor: row.posicaoMotor,
        velocidadeMaxima: row.velocidadeMaxima,
        acel0a97: row.acel0a97,
        acel0a161: row.acel0a161,
        gLateral: row.gLateral,
        tipoPneu: row.tipoPneu,
        estiloPilotagem: row.estiloPilotagem,
        usoUrbano: Boolean(row.usoUrbano),
        corCarro: row.corCarro,
        limites,
        criadoEm: row.criadoEm,
        atualizadoEm: row.atualizadoEm
    };
}

function formatarSetupRow(row, includeDados = false) {
    const base = {
        id: row.id,
        nomeSetup: row.nomeSetup,
        carId: row.carId,
        nomeCarro: row.nomeCarro || null,
        estiloPilotagem: row.estiloPilotagem,
        scoreFinal: row.scoreFinal,
        geradoPorIa: Boolean(row.geradoPorIa),
        explicacaoIa: row.explicacaoIa || '',
        criadoEm: row.criadoEm
    };
    if (includeDados) {
        let dados = {};
        try {
            dados = JSON.parse(row.dadosJson || '{}');
        } catch {
            dados = {};
        }
        base.dados = dados;
    }
    return base;
}

async function carroPertenceAoUsuario(carId, userId) {
    const { rows } = await query(
        'SELECT id FROM cars WHERE id = $1 AND user_id = $2',
        [carId, userId]
    );
    return Boolean(rows[0]);
}

// =========================================================================
// CARROS (isolados estritamente por user_id)
// =========================================================================

router.get('/cars', async (req, res) => {
    try {
        const { rows } = await query(
            'SELECT * FROM cars WHERE user_id = $1 ORDER BY id DESC',
            [req.user.id]
        );
        return res.status(200).json({ ok: true, data: rows.map(formatarCarroRow) });
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'list_cars_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao listar carros da garagem.' });
    }
});

router.get('/cars/:id', validateParams(idParamSchema), async (req, res) => {
    try {
        const { rows } = await query(
            'SELECT * FROM cars WHERE id = $1 AND user_id = $2',
            [req.validatedParams.id, req.user.id]
        );
        if (!rows[0]) {
            return res.status(404).json({ ok: false, code: 'CAR_NOT_FOUND', message: 'Carro não encontrado.' });
        }
        return res.status(200).json({ ok: true, data: formatarCarroRow(rows[0]) });
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'get_car_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao buscar dados do carro.' });
    }
});

router.post('/cars', validateBody(createCarSchema), async (req, res) => {
    try {
        const b = req.validatedBody;
        const limites = normalizarLimites(b.limites || {});

        const { rows } = await query(`
            INSERT INTO cars (
                user_id, nome, descricao, potencia, "unidadePotencia", torque, "unidadeTorque",
                peso, "pesoDianteira", cilindrada, transmissao, "posicaoMotor",
                "velocidadeMaxima", acel0a97, acel0a161, "gLateral", "tipoPneu",
                "estiloPilotagem", "usoUrbano", "corCarro", "limitesJson"
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7,
                $8, $9, $10, $11, $12,
                $13, $14, $15, $16, $17,
                $18, $19, $20, $21
            ) RETURNING *
        `, [
            req.user.id,
            b.nome,
            b.descricao ?? '',
            b.potencia ?? 955.0,
            b.unidadePotencia ?? 'kW',
            b.torque ?? 1069.0,
            b.unidadeTorque ?? 'Nm',
            b.peso ?? 1449.0,
            b.pesoDianteira ?? 55.0,
            b.cilindrada ?? 5.4,
            b.transmissao ?? 'AWD',
            b.posicaoMotor ?? 'Dianteiro',
            b.velocidadeMaxima ?? 394.0,
            b.acel0a97 ?? 1.75,
            b.acel0a161 ?? 3.567,
            b.gLateral ?? 1.25,
            b.tipoPneu ?? 'Semi-Slick',
            b.estiloPilotagem ?? 'Circuito e Rua',
            b.usoUrbano ? 1 : 0,
            b.corCarro ?? '#2563eb',
            JSON.stringify(limites)
        ]);

        return res.status(201).json({
            ok: true,
            message: 'Carro cadastrado com sucesso.',
            data: formatarCarroRow(rows[0])
        });
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'create_car_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao cadastrar o carro.' });
    }
});

router.put('/cars/:id', validateParams(idParamSchema), validateBody(updateCarSchema), async (req, res) => {
    try {
        const id = req.validatedParams.id;
        const busca = await query(
            'SELECT * FROM cars WHERE id = $1 AND user_id = $2',
            [id, req.user.id]
        );
        const existente = busca.rows[0];
        if (!existente) {
            return res.status(404).json({ ok: false, code: 'CAR_NOT_FOUND', message: 'Carro não encontrado.' });
        }

        const b = req.validatedBody;
        let limitesAntigos = {};
        try {
            limitesAntigos = JSON.parse(existente.limitesJson || '{}');
        } catch {
            limitesAntigos = {};
        }
        const limites = normalizarLimites({ ...limitesAntigos, ...(b.limites || {}) });

        const { rows } = await query(`
            UPDATE cars SET
                nome = $1,
                descricao = $2,
                potencia = $3,
                "unidadePotencia" = $4,
                torque = $5,
                "unidadeTorque" = $6,
                peso = $7,
                "pesoDianteira" = $8,
                cilindrada = $9,
                transmissao = $10,
                "posicaoMotor" = $11,
                "velocidadeMaxima" = $12,
                acel0a97 = $13,
                acel0a161 = $14,
                "gLateral" = $15,
                "tipoPneu" = $16,
                "estiloPilotagem" = $17,
                "usoUrbano" = $18,
                "corCarro" = $19,
                "limitesJson" = $20,
                "atualizadoEm" = ${AGORA_SQL}
            WHERE id = $21 AND user_id = $22
            RETURNING *
        `, [
            b.nome ?? existente.nome,
            b.descricao ?? existente.descricao,
            b.potencia ?? existente.potencia,
            b.unidadePotencia ?? existente.unidadePotencia,
            b.torque ?? existente.torque,
            b.unidadeTorque ?? existente.unidadeTorque,
            b.peso ?? existente.peso,
            b.pesoDianteira ?? existente.pesoDianteira,
            b.cilindrada ?? existente.cilindrada,
            b.transmissao ?? existente.transmissao,
            b.posicaoMotor ?? existente.posicaoMotor,
            b.velocidadeMaxima ?? existente.velocidadeMaxima,
            b.acel0a97 ?? existente.acel0a97,
            b.acel0a161 ?? existente.acel0a161,
            b.gLateral ?? existente.gLateral,
            b.tipoPneu ?? existente.tipoPneu,
            b.estiloPilotagem ?? existente.estiloPilotagem,
            b.usoUrbano !== undefined ? (b.usoUrbano ? 1 : 0) : existente.usoUrbano,
            b.corCarro ?? existente.corCarro,
            JSON.stringify(limites),
            id,
            req.user.id
        ]);

        return res.status(200).json({
            ok: true,
            message: 'Carro atualizado com sucesso.',
            data: formatarCarroRow(rows[0])
        });
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'update_car_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao atualizar dados do carro.' });
    }
});

router.delete('/cars/:id', validateParams(idParamSchema), async (req, res) => {
    try {
        const id = req.validatedParams.id;
        // Sem trava global COUNT(*) <= 1: usuário pode remover até o último carro da própria garagem
        const info = await query(
            'DELETE FROM cars WHERE id = $1 AND user_id = $2',
            [id, req.user.id]
        );
        if (info.rowCount === 0) {
            return res.status(404).json({ ok: false, code: 'CAR_NOT_FOUND', message: 'Carro não encontrado.' });
        }
        return res.status(200).json({ ok: true, message: 'Carro removido da garagem.' });
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'delete_car_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao remover carro.' });
    }
});

// =========================================================================
// SETUPS (isolados estritamente por user_id; sem OR carId IS NULL)
// =========================================================================

router.get('/setups', validateQuery(listSetupsQuerySchema), async (req, res) => {
    try {
        const { carId } = req.validatedQuery;
        let resultado;
        if (carId) {
            resultado = await query(`
                SELECT s.id, s."nomeSetup", s."carId", s."estiloPilotagem", s."scoreFinal",
                       s."geradoPorIa", s."explicacaoIa", s."criadoEm", c.nome AS "nomeCarro"
                FROM setups s
                LEFT JOIN cars c ON s."carId" = c.id AND c.user_id = $1
                WHERE s.user_id = $1 AND s."carId" = $2
                ORDER BY s.id DESC
            `, [req.user.id, carId]);
        } else {
            resultado = await query(`
                SELECT s.id, s."nomeSetup", s."carId", s."estiloPilotagem", s."scoreFinal",
                       s."geradoPorIa", s."explicacaoIa", s."criadoEm", c.nome AS "nomeCarro"
                FROM setups s
                LEFT JOIN cars c ON s."carId" = c.id AND c.user_id = $1
                WHERE s.user_id = $1
                ORDER BY s.id DESC
            `, [req.user.id]);
        }
        return res.status(200).json({
            ok: true,
            data: resultado.rows.map((r) => formatarSetupRow(r, false))
        });
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'list_setups_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao listar setups.' });
    }
});

router.get('/setups/:id', validateParams(idParamSchema), async (req, res) => {
    try {
        const { rows } = await query(`
            SELECT s.*, c.nome AS "nomeCarro"
            FROM setups s
            LEFT JOIN cars c ON s."carId" = c.id AND c.user_id = $2
            WHERE s.id = $1 AND s.user_id = $2
        `, [req.validatedParams.id, req.user.id]);
        if (!rows[0]) {
            return res.status(404).json({ ok: false, code: 'SETUP_NOT_FOUND', message: 'Setup não encontrado.' });
        }
        return res.status(200).json({ ok: true, data: formatarSetupRow(rows[0], true) });
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'get_setup_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao buscar setup.' });
    }
});

router.post('/setups', validateBody(createSetupSchema), async (req, res) => {
    try {
        const b = req.validatedBody;
        const carId = b.carId ?? null;
        if (carId !== null) {
            const okDono = await carroPertenceAoUsuario(carId, req.user.id);
            if (!okDono) {
                return res.status(404).json({ ok: false, code: 'CAR_NOT_FOUND', message: 'Carro vinculado não encontrado.' });
            }
        }

        const { rows } = await query(`
            INSERT INTO setups (
                user_id, "nomeSetup", "dadosJson", "carId", "estiloPilotagem",
                "scoreFinal", "geradoPorIa", "explicacaoIa", "criadoEm"
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, ${AGORA_SQL}
            ) RETURNING *
        `, [
            req.user.id,
            b.nomeSetup,
            JSON.stringify(b.dados || {}),
            carId,
            b.estiloPilotagem || b.dados?.estiloPilotagem || 'Circuito e Rua',
            b.scoreFinal ?? 0,
            b.geradoPorIa ? 1 : 0,
            b.explicacaoIa ?? ''
        ]);

        return res.status(201).json({
            ok: true,
            message: 'Setup salvo com sucesso.',
            id: rows[0].id,
            data: formatarSetupRow(rows[0], true)
        });
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'create_setup_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao salvar setup.' });
    }
});

router.put('/setups/:id', validateParams(idParamSchema), validateBody(updateSetupSchema), async (req, res) => {
    try {
        const id = req.validatedParams.id;
        const busca = await query(
            'SELECT * FROM setups WHERE id = $1 AND user_id = $2',
            [id, req.user.id]
        );
        const existente = busca.rows[0];
        if (!existente) {
            return res.status(404).json({ ok: false, code: 'SETUP_NOT_FOUND', message: 'Setup não encontrado.' });
        }

        const b = req.validatedBody;
        const carId = b.carId !== undefined ? b.carId : existente.carId;
        if (carId !== null) {
            const okDono = await carroPertenceAoUsuario(carId, req.user.id);
            if (!okDono) {
                return res.status(404).json({ ok: false, code: 'CAR_NOT_FOUND', message: 'Carro vinculado não encontrado.' });
            }
        }

        let dadosAntigos = {};
        try {
            dadosAntigos = JSON.parse(existente.dadosJson || '{}');
        } catch {
            dadosAntigos = {};
        }
        const novosDados = b.dados !== undefined ? b.dados : dadosAntigos;

        const { rows } = await query(`
            UPDATE setups SET
                "nomeSetup" = $1,
                "dadosJson" = $2,
                "carId" = $3,
                "estiloPilotagem" = $4,
                "scoreFinal" = $5,
                "geradoPorIa" = $6,
                "explicacaoIa" = $7
            WHERE id = $8 AND user_id = $9
            RETURNING *
        `, [
            b.nomeSetup ?? existente.nomeSetup,
            JSON.stringify(novosDados),
            carId,
            b.estiloPilotagem ?? existente.estiloPilotagem,
            b.scoreFinal ?? existente.scoreFinal,
            b.geradoPorIa !== undefined ? (b.geradoPorIa ? 1 : 0) : existente.geradoPorIa,
            b.explicacaoIa ?? existente.explicacaoIa,
            id,
            req.user.id
        ]);

        return res.status(200).json({
            ok: true,
            message: 'Setup atualizado com sucesso.',
            data: formatarSetupRow(rows[0], true)
        });
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'update_setup_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao atualizar setup.' });
    }
});

router.delete('/setups/:id', validateParams(idParamSchema), async (req, res) => {
    try {
        const info = await query(
            'DELETE FROM setups WHERE id = $1 AND user_id = $2',
            [req.validatedParams.id, req.user.id]
        );
        if (info.rowCount === 0) {
            return res.status(404).json({ ok: false, code: 'SETUP_NOT_FOUND', message: 'Setup não encontrado.' });
        }
        return res.status(200).json({ ok: true, message: 'Setup deletado com sucesso.' });
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'delete_setup_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao deletar setup.' });
    }
});

router.get('/setups/:id/export', validateParams(idParamSchema), async (req, res) => {
    try {
        const { rows } = await query(
            'SELECT * FROM setups WHERE id = $1 AND user_id = $2',
            [req.validatedParams.id, req.user.id]
        );
        const setup = rows[0];
        if (!setup) {
            return res.status(404).json({ ok: false, code: 'SETUP_NOT_FOUND', message: 'Setup não encontrado.' });
        }

        let configuracoes = {};
        try {
            configuracoes = JSON.parse(setup.dadosJson || '{}');
        } catch {
            configuracoes = {};
        }

        const dadosExportacao = {
            nome: setup.nomeSetup,
            carId: setup.carId,
            estiloPilotagem: setup.estiloPilotagem,
            scoreFinal: setup.scoreFinal,
            explicacaoIa: setup.explicacaoIa || '',
            configuracoes,
            dataExportacao: new Date().toISOString()
        };

        const safeName = String(setup.nomeSetup || 'setup').replace(/[^a-z0-9_-]/gi, '_');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="setup_${safeName}.json"`);
        return res.status(200).send(JSON.stringify(dadosExportacao, null, 2));
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'export_setup_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao exportar setup.' });
    }
});

// =========================================================================
// USER_SETTINGS (por user_id; nunca expõe ou aceita geminiApiKey / prompt global)
// =========================================================================

router.get('/settings', async (req, res) => {
    try {
        const { rows } = await query(
            'SELECT valor_json, atualizado_em FROM user_settings WHERE user_id = $1',
            [req.user.id]
        );
        const valor = rows[0] && rows[0].valor_json && typeof rows[0].valor_json === 'object'
            ? rows[0].valor_json
            : {};

        return res.status(200).json({
            ok: true,
            data: {
                activeCarId: valor.activeCarId ?? null,
                unidadePotenciaPadrao: valor.unidadePotenciaPadrao || 'kW',
                unidadeTorquePadrao: valor.unidadeTorquePadrao || 'Nm',
                limites: normalizarLimites(valor.limites || {}),
                atualizadoEm: rows[0] ? rows[0].atualizado_em : null
            }
        });
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'get_user_settings_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao carregar preferências do usuário.' });
    }
});

router.put('/settings', validateBody(updateUserSettingsSchema), async (req, res) => {
    try {
        const b = req.validatedBody;
        if (b.activeCarId !== undefined && b.activeCarId !== null) {
            const okDono = await carroPertenceAoUsuario(b.activeCarId, req.user.id);
            if (!okDono) {
                return res.status(404).json({ ok: false, code: 'CAR_NOT_FOUND', message: 'Carro ativo não encontrado na sua garagem.' });
            }
        }

        const atualRes = await query(
            'SELECT valor_json FROM user_settings WHERE user_id = $1',
            [req.user.id]
        );
        const atual = atualRes.rows[0] && atualRes.rows[0].valor_json && typeof atualRes.rows[0].valor_json === 'object'
            ? atualRes.rows[0].valor_json
            : {};

        const novosDados = {
            activeCarId: b.activeCarId !== undefined ? b.activeCarId : (atual.activeCarId ?? null),
            unidadePotenciaPadrao: b.unidadePotenciaPadrao ?? atual.unidadePotenciaPadrao ?? 'kW',
            unidadeTorquePadrao: b.unidadeTorquePadrao ?? atual.unidadeTorquePadrao ?? 'Nm',
            limites: normalizarLimites({ ...(atual.limites || {}), ...(b.limites || {}) })
        };

        const { rows } = await query(`
            INSERT INTO user_settings (user_id, valor_json, atualizado_em)
            VALUES ($1, $2::jsonb, NOW())
            ON CONFLICT (user_id) DO UPDATE
                SET valor_json = EXCLUDED.valor_json,
                    atualizado_em = NOW()
            RETURNING valor_json, atualizado_em
        `, [req.user.id, JSON.stringify(novosDados)]);

        return res.status(200).json({
            ok: true,
            message: 'Preferências salvas com sucesso.',
            data: {
                ...rows[0].valor_json,
                atualizadoEm: rows[0].atualizado_em
            }
        });
    } catch (erro) {
        logger.error({ component: 'garage', err: erro.message }, 'update_user_settings_failed');
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'Erro ao salvar preferências.' });
    }
});

module.exports = router;
