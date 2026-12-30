const { query, DEFAULT_LIMITS, AGORA_SQL } = require('../database/db');

function normalizarLimites(limitesInput = {}) {
    const m = { ...DEFAULT_LIMITS };

    if (limitesInput && typeof limitesInput === 'object') {
        Object.keys(limitesInput).forEach(k => {
            const val = limitesInput[k];
            if (val !== null && val !== undefined && val !== '') {
                const num = Number(val);
                if (!Number.isNaN(num)) {
                    m[k] = num;
                } else if (typeof val === 'string') {
                    m[k] = val;
                }
            }
        });
    }

    // Sincroniza limites por eixo e globais para compatibilidade total
    if (limitesInput.pneuMin !== undefined && limitesInput.pneuMin !== null && limitesInput.pneuDiantMin === undefined) {
        m.pneuDiantMin = parseFloat(limitesInput.pneuMin) || DEFAULT_LIMITS.pneuDiantMin;
        m.pneuTrasMin = parseFloat(limitesInput.pneuMin) || DEFAULT_LIMITS.pneuTrasMin;
    }
    if (limitesInput.pneuMax !== undefined && limitesInput.pneuMax !== null && limitesInput.pneuDiantMax === undefined) {
        m.pneuDiantMax = parseFloat(limitesInput.pneuMax) || DEFAULT_LIMITS.pneuDiantMax;
        m.pneuTrasMax = parseFloat(limitesInput.pneuMax) || DEFAULT_LIMITS.pneuTrasMax;
    }
    if (limitesInput.molaMin !== undefined && limitesInput.molaMin !== null && limitesInput.molaDiantMin === undefined) {
        m.molaDiantMin = parseFloat(limitesInput.molaMin) || DEFAULT_LIMITS.molaDiantMin;
        m.molaTrasMin = parseFloat(limitesInput.molaMin) || DEFAULT_LIMITS.molaTrasMin;
    }
    if (limitesInput.molaMax !== undefined && limitesInput.molaMax !== null && limitesInput.molaDiantMax === undefined) {
        m.molaDiantMax = parseFloat(limitesInput.molaMax) || DEFAULT_LIMITS.molaDiantMax;
        m.molaTrasMax = parseFloat(limitesInput.molaMax) || DEFAULT_LIMITS.molaTrasMax;
    }

    // Garante que nenhum valor mínimo ultrapasse o máximo correspondente
    const pares = [
        ['pneuDiantMin', 'pneuDiantMax'],
        ['pneuTrasMin', 'pneuTrasMax'],
        ['camberDiantMin', 'camberDiantMax'],
        ['camberTrasMin', 'camberTrasMax'],
        ['toeDiantMin', 'toeDiantMax'],
        ['toeTrasMin', 'toeTrasMax'],
        ['casterMin', 'casterMax'],
        ['arbDiantMin', 'arbDiantMax'],
        ['arbTrasMin', 'arbTrasMax'],
        ['molaDiantMin', 'molaDiantMax'],
        ['molaTrasMin', 'molaTrasMax'],
        ['alturaDiantMin', 'alturaDiantMax'],
        ['alturaTrasMin', 'alturaTrasMax'],
        ['retornoDiantMin', 'retornoDiantMax'],
        ['retornoTrasMin', 'retornoTrasMax'],
        ['compDiantMin', 'compDiantMax'],
        ['compTrasMin', 'compTrasMax'],
        ['aeroDiantMin', 'aeroDiantMax'],
        ['aeroTrasMin', 'aeroTrasMax'],
        ['freioBalancoMin', 'freioBalancoMax'],
        ['freioPressaoMin', 'freioPressaoMax'],
        ['difDiantAcelMin', 'difDiantAcelMax'],
        ['difDiantDesacelMin', 'difDiantDesacelMax'],
        ['difTrasAcelMin', 'difTrasAcelMax'],
        ['difTrasDesacelMin', 'difTrasDesacelMax'],
        ['difCentralMin', 'difCentralMax']
    ];
    pares.forEach(([kMin, kMax]) => {
        if (typeof m[kMin] === 'number' && typeof m[kMax] === 'number' && m[kMin] > m[kMax]) {
            const temp = m[kMin];
            m[kMin] = m[kMax];
            m[kMax] = temp;
        }
    });

    // Mantém chaves gerais sincronizadas com o range amplo
    m.pneuMin = Math.min(m.pneuDiantMin, m.pneuTrasMin);
    m.pneuMax = Math.max(m.pneuDiantMax, m.pneuTrasMax);
    m.molaMin = Math.min(m.molaDiantMin, m.molaTrasMin);
    m.molaMax = Math.max(m.molaDiantMax, m.molaTrasMax);
    m.alturaMin = Math.min(m.alturaDiantMin, m.alturaTrasMin);
    m.alturaMax = Math.max(m.alturaDiantMax, m.alturaTrasMax);
    m.aeroMin = Math.min(m.aeroDiantMin, m.aeroTrasMin);
    m.aeroMax = Math.max(m.aeroDiantMax, m.aeroTrasMax);
    m.arbMin = Math.min(m.arbDiantMin, m.arbTrasMin);
    m.arbMax = Math.max(m.arbDiantMax, m.arbTrasMax);
    m.retornoMin = Math.min(m.retornoDiantMin, m.retornoTrasMin);
    m.retornoMax = Math.max(m.retornoDiantMax, m.retornoTrasMax);
    m.compMin = Math.min(m.compDiantMin, m.compTrasMin);
    m.compMax = Math.max(m.compDiantMax, m.compTrasMax);

    return m;
}

function formatarCarroRow(row) {
    if (!row) return null;
    let limites = { ...DEFAULT_LIMITS };
    try {
        limites = normalizarLimites(JSON.parse(row.limitesJson || '{}'));
    } catch (e) {
        limites = { ...DEFAULT_LIMITS };
    }
    return {
        ...row,
        usoUrbano: Boolean(row.usoUrbano),
        limites
    };
}

function parseId(valor) {
    const id = Number(valor);
    return Number.isInteger(id) && id > 0 ? id : null;
}

const carController = {
    listarCarros: async (req, res) => {
        try {
            const { rows } = await query('SELECT * FROM cars ORDER BY id DESC');
            res.status(200).json(rows.map(formatarCarroRow));
        } catch (erro) {
            console.error('Erro ao listar carros:', erro);
            res.status(500).json({ erro: 'Erro ao listar carros da garagem.' });
        }
    },

    buscarCarroPorId: async (req, res) => {
        try {
            const id = parseId(req.params.id);
            if (!id) {
                return res.status(404).json({ erro: 'Carro não encontrado.' });
            }
            const { rows } = await query('SELECT * FROM cars WHERE id = $1', [id]);
            if (!rows[0]) {
                return res.status(404).json({ erro: 'Carro não encontrado.' });
            }
            res.status(200).json(formatarCarroRow(rows[0]));
        } catch (erro) {
            console.error('Erro ao buscar carro:', erro);
            res.status(500).json({ erro: 'Erro ao buscar dados do carro.' });
        }
    },

    criarCarro: async (req, res) => {
        try {
            const b = req.body;
            if (!b.nome || !String(b.nome).trim()) {
                return res.status(400).json({ erro: 'O nome do carro é obrigatório.' });
            }

            const limites = normalizarLimites(b.limites || {});
            const insert = await query(`
                INSERT INTO cars (
                    nome, descricao, potencia, "unidadePotencia", torque, "unidadeTorque",
                    peso, "pesoDianteira", cilindrada, transmissao, "posicaoMotor",
                    "velocidadeMaxima", acel0a97, acel0a161, "gLateral", "tipoPneu",
                    "estiloPilotagem", "usoUrbano", "corCarro", "limitesJson"
                ) VALUES (
                    $1, $2, $3, $4, $5, $6,
                    $7, $8, $9, $10, $11,
                    $12, $13, $14, $15, $16,
                    $17, $18, $19, $20
                ) RETURNING id
            `, [
                String(b.nome).trim(),
                b.descricao || '',
                parseFloat(b.potencia) || 955.0,
                b.unidadePotencia || 'kW',
                parseFloat(b.torque) || 1069.0,
                b.unidadeTorque || 'Nm',
                parseFloat(b.peso) || 1449.0,
                parseFloat(b.pesoDianteira) || 55.0,
                parseFloat(b.cilindrada) || 5.40,
                b.transmissao || 'AWD',
                b.posicaoMotor || 'Dianteiro',
                parseFloat(b.velocidadeMaxima) || 394.0,
                parseFloat(b.acel0a97) || 1.750,
                parseFloat(b.acel0a161) || 3.567,
                parseFloat(b.gLateral) || 1.25,
                b.tipoPneu || 'Semi-Slick',
                b.estiloPilotagem || 'Circuito e Rua',
                b.usoUrbano ? 1 : 0,
                b.corCarro || '#2563eb',
                JSON.stringify(limites)
            ]);

            const novoId = insert.rows[0].id;

            // Atualiza também settings com o novo carro ativo e seus limites
            const rowSettings = await query('SELECT "valorJson" FROM settings WHERE id = 1');
            const currentSettings = rowSettings.rows[0] && rowSettings.rows[0].valorJson
                ? JSON.parse(rowSettings.rows[0].valorJson)
                : {};
            await query(
                'INSERT INTO settings (id, "valorJson") VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET "valorJson" = EXCLUDED."valorJson"',
                [JSON.stringify({ ...currentSettings, ...limites, activeCarId: novoId })]
            );

            const novoCarro = await query('SELECT * FROM cars WHERE id = $1', [novoId]);
            res.status(201).json({
                mensagem: 'Carro cadastrado com sucesso na Garagem PostgreSQL!',
                carro: formatarCarroRow(novoCarro.rows[0])
            });
        } catch (erro) {
            console.error('Erro ao criar carro:', erro);
            res.status(500).json({ erro: 'Erro ao cadastrar o carro no banco de dados.' });
        }
    },

    atualizarCarro: async (req, res) => {
        try {
            const id = parseId(req.params.id);
            if (!id) {
                return res.status(404).json({ erro: 'Carro não encontrado para atualização.' });
            }
            const busca = await query('SELECT * FROM cars WHERE id = $1', [id]);
            const existente = busca.rows[0];
            if (!existente) {
                return res.status(404).json({ erro: 'Carro não encontrado para atualização.' });
            }

            const b = req.body;
            const limitesAntigos = JSON.parse(existente.limitesJson || '{}');
            const limites = normalizarLimites({ ...limitesAntigos, ...(b.limites || {}) });

            await query(`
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
                WHERE id = $21
            `, [
                b.nome !== undefined ? String(b.nome).trim() : existente.nome,
                b.descricao !== undefined ? b.descricao : existente.descricao,
                b.potencia !== undefined ? parseFloat(b.potencia) : existente.potencia,
                b.unidadePotencia || existente.unidadePotencia,
                b.torque !== undefined ? parseFloat(b.torque) : existente.torque,
                b.unidadeTorque || existente.unidadeTorque,
                b.peso !== undefined ? parseFloat(b.peso) : existente.peso,
                b.pesoDianteira !== undefined ? parseFloat(b.pesoDianteira) : existente.pesoDianteira,
                b.cilindrada !== undefined ? parseFloat(b.cilindrada) : existente.cilindrada,
                b.transmissao || existente.transmissao,
                b.posicaoMotor || existente.posicaoMotor,
                b.velocidadeMaxima !== undefined ? parseFloat(b.velocidadeMaxima) : existente.velocidadeMaxima,
                b.acel0a97 !== undefined ? parseFloat(b.acel0a97) : existente.acel0a97,
                b.acel0a161 !== undefined ? parseFloat(b.acel0a161) : existente.acel0a161,
                b.gLateral !== undefined ? parseFloat(b.gLateral) : existente.gLateral,
                b.tipoPneu || existente.tipoPneu,
                b.estiloPilotagem || existente.estiloPilotagem,
                b.usoUrbano !== undefined ? (b.usoUrbano ? 1 : 0) : existente.usoUrbano,
                b.corCarro || existente.corCarro,
                JSON.stringify(limites),
                id
            ]);

            // Sincroniza settings globais se este for o carro ativo
            const rowSettings = await query('SELECT "valorJson" FROM settings WHERE id = 1');
            const currentSettings = rowSettings.rows[0] && rowSettings.rows[0].valorJson
                ? JSON.parse(rowSettings.rows[0].valorJson)
                : {};
            await query(
                'INSERT INTO settings (id, "valorJson") VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET "valorJson" = EXCLUDED."valorJson"',
                [JSON.stringify({ ...currentSettings, ...limites, activeCarId: id })]
            );

            const atualizado = await query('SELECT * FROM cars WHERE id = $1', [id]);
            res.status(200).json({
                mensagem: 'Carro e limites atualizados com sucesso!',
                carro: formatarCarroRow(atualizado.rows[0])
            });
        } catch (erro) {
            console.error('Erro ao atualizar carro:', erro);
            res.status(500).json({ erro: 'Erro ao atualizar dados do carro.' });
        }
    },

    deletarCarro: async (req, res) => {
        try {
            const id = parseId(req.params.id);
            if (!id) {
                return res.status(404).json({ erro: 'Carro não encontrado.' });
            }
            const totalRows = await query('SELECT COUNT(*)::int AS c FROM cars');
            if (totalRows.rows[0].c <= 1) {
                return res.status(400).json({ erro: 'Mantenha pelo menos um carro cadastrado na garagem.' });
            }

            const info = await query('DELETE FROM cars WHERE id = $1', [id]);
            if (info.rowCount === 0) {
                return res.status(404).json({ erro: 'Carro não encontrado.' });
            }

            res.status(200).json({ mensagem: 'Carro removido da garagem com sucesso.' });
        } catch (erro) {
            console.error('Erro ao remover carro:', erro);
            res.status(500).json({ erro: 'Erro ao remover carro.' });
        }
    },

    normalizarLimites
};

module.exports = carController;
