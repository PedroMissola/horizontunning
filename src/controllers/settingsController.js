const { query, DEFAULT_LIMITS, AGORA_SQL } = require('../database/db');
const { normalizarLimites } = require('./carController');

const MODELO_PADRAO = 'gemini-helium';

// Modelos descontinuados pelo Google: redireciona para o substituto oficial
const MODELOS_DEPRECADOS = {
    'gemini-2.5-flash': 'gemini-3.5-flash-lite',
    'gemini-2.5-pro': 'gemini-3.8-flash',
    'gemini-4-argon': 'gemini-4-carbon'
};

function normalizarModelo(modelo) {
    const m = String(modelo || '').trim();
    if (!m) return MODELO_PADRAO;
    return MODELOS_DEPRECADOS[m] || m;
}

async function lerSettingsBanco() {
    const { rows } = await query('SELECT "valorJson" FROM settings WHERE id = 1');
    const row = rows[0];
    if (!row || !row.valorJson) return { ...DEFAULT_LIMITS };
    try {
        return { ...DEFAULT_LIMITS, ...JSON.parse(row.valorJson) };
    } catch (e) {
        return { ...DEFAULT_LIMITS };
    }
}

const settingsController = {
    getLimits: async (req, res) => {
        try {
            const saved = await lerSettingsBanco();
            const temChaveEnv = Boolean(process.env.GEMINI_API_KEY);
            const temChaveSalva = Boolean(saved.geminiApiKey && String(saved.geminiApiKey).trim().length > 5);

            // Não expõe a chave inteira na resposta de leitura, apenas máscara e status
            const { geminiApiKey, ...publicSettings } = saved;
            res.json({
                ...normalizarLimites(publicSettings),
                activeCarId: saved.activeCarId || 1,
                geminiConfigured: temChaveEnv || temChaveSalva,
                geminiKeySource: temChaveEnv ? 'env' : (temChaveSalva ? 'database' : 'none'),
                geminiModel: normalizarModelo(saved.geminiModel),
                agentTemperature: saved.agentTemperature !== undefined ? Number(saved.agentTemperature) : 0.4,
                agentStyle: saved.agentStyle || 'tecnico',
                agentPriority: saved.agentPriority || 'equilibrio',
                agentCustomPrompt: saved.agentCustomPrompt || ''
            });
        } catch (erro) {
            console.error('Erro ao buscar limites:', erro);
            res.status(500).json({ erro: 'Erro ao carregar configurações.' });
        }
    },

    saveLimits: async (req, res) => {
        try {
            const atual = await lerSettingsBanco();
            const body = req.body || {};

            // Preserva a chave Gemini anterior se o usuário não enviou uma nova string
            let novaChave = atual.geminiApiKey || '';
            if (body.geminiApiKey !== undefined) {
                const trimmed = String(body.geminiApiKey).trim();
                if (trimmed && !trimmed.includes('••••')) {
                    novaChave = trimmed;
                } else if (trimmed === '') {
                    novaChave = '';
                }
            }

            const limitesNormalizados = normalizarLimites({ ...atual, ...body });
            const novosDados = {
                ...atual,
                ...limitesNormalizados,
                activeCarId: body.activeCarId !== undefined ? Number(body.activeCarId) : (atual.activeCarId || 1),
                geminiModel: normalizarModelo(body.geminiModel || atual.geminiModel),
                geminiApiKey: novaChave,
                agentTemperature: body.agentTemperature !== undefined ? parseFloat(body.agentTemperature) : (atual.agentTemperature ?? 0.4),
                agentStyle: body.agentStyle || atual.agentStyle || 'tecnico',
                agentPriority: body.agentPriority || atual.agentPriority || 'equilibrio',
                agentCustomPrompt: body.agentCustomPrompt !== undefined ? body.agentCustomPrompt : (atual.agentCustomPrompt || '')
            };

            await query(
                'INSERT INTO settings (id, "valorJson") VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET "valorJson" = EXCLUDED."valorJson"',
                [JSON.stringify(novosDados)]
            );

            // Se houver um activeCarId, também sincroniza os limites no carro ativo
            if (novosDados.activeCarId) {
                const resultado = await query('SELECT id, "limitesJson" FROM cars WHERE id = $1', [novosDados.activeCarId]);
                const car = resultado.rows[0];
                if (car) {
                    const carLimits = normalizarLimites({ ...JSON.parse(car.limitesJson || '{}'), ...limitesNormalizados });
                    await query(`UPDATE cars SET "limitesJson" = $1, "atualizadoEm" = ${AGORA_SQL} WHERE id = $2`, [JSON.stringify(carLimits), car.id]);
                }
            }

            res.status(200).json({
                mensagem: 'Limites e configurações salvos com sucesso no PostgreSQL!',
                geminiConfigured: Boolean(process.env.GEMINI_API_KEY || novaChave)
            });
        } catch (erro) {
            console.error('Erro ao salvar limites:', erro);
            res.status(500).json({ erro: 'Erro ao salvar configurações no banco.' });
        }
    },

    lerSettingsBanco
};

module.exports = settingsController;
