const { query, AGORA_SQL } = require('../database/db');

function parseId(valor) {
    const id = Number(valor);
    return Number.isInteger(id) && id > 0 ? id : null;
}

const setupController = {
    salvarSetup: async (req, res) => {
        try {
            const { nomeSetup, carId, scoreFinal, geradoPorIa, explicacaoIa, ...dados } = req.body;

            if (!nomeSetup) {
                return res.status(400).json({ erro: 'O nome do setup é obrigatório.' });
            }

            const info = await query(`
                INSERT INTO setups ("nomeSetup", "dadosJson", "carId", "estiloPilotagem", "scoreFinal", "geradoPorIa", "explicacaoIa", "criadoEm")
                VALUES ($1, $2, $3, $4, $5, $6, $7, ${AGORA_SQL})
                RETURNING id
            `, [
                String(nomeSetup).trim(),
                JSON.stringify(dados),
                carId ? Number(carId) : null,
                dados.estiloPilotagem || 'Circuito e Rua',
                scoreFinal ? Number(scoreFinal) : 0,
                geradoPorIa ? 1 : 0,
                explicacaoIa || ''
            ]);

            res.status(201).json({ mensagem: 'Setup salvo com sucesso', id: info.rows[0].id });
        } catch (erro) {
            console.error(erro);
            res.status(500).json({ erro: 'Erro ao salvar o setup.' });
        }
    },

    listarSetups: async (req, res) => {
        try {
            const carId = req.query.carId ? Number(req.query.carId) : null;
            let resultado;
            if (carId) {
                resultado = await query(`
                    SELECT s.id, s."nomeSetup", s."carId", s."estiloPilotagem", s."scoreFinal", s."geradoPorIa", s."explicacaoIa", s."criadoEm", c.nome AS "nomeCarro"
                    FROM setups s
                    LEFT JOIN cars c ON s."carId" = c.id
                    WHERE s."carId" = $1 OR s."carId" IS NULL
                    ORDER BY s.id DESC
                `, [carId]);
            } else {
                resultado = await query(`
                    SELECT s.id, s."nomeSetup", s."carId", s."estiloPilotagem", s."scoreFinal", s."geradoPorIa", s."explicacaoIa", s."criadoEm", c.nome AS "nomeCarro"
                    FROM setups s
                    LEFT JOIN cars c ON s."carId" = c.id
                    ORDER BY s.id DESC
                `);
            }
            res.status(200).json(resultado.rows);
        } catch (erro) {
            console.error(erro);
            res.status(500).json({ erro: 'Erro ao listar os setups.' });
        }
    },

    buscarSetupPorId: async (req, res) => {
        try {
            const id = parseId(req.params.id);
            if (!id) {
                return res.status(404).json({ erro: 'Setup não encontrado.' });
            }
            const resultado = await query('SELECT * FROM setups WHERE id = $1', [id]);
            const setup = resultado.rows[0];

            if (!setup) {
                return res.status(404).json({ erro: 'Setup não encontrado.' });
            }

            const dadosFormatados = {
                id: setup.id,
                nomeSetup: setup.nomeSetup,
                carId: setup.carId,
                estiloPilotagem: setup.estiloPilotagem,
                scoreFinal: setup.scoreFinal,
                geradoPorIa: Boolean(setup.geradoPorIa),
                explicacaoIa: setup.explicacaoIa || '',
                criadoEm: setup.criadoEm,
                dados: JSON.parse(setup.dadosJson)
            };

            res.status(200).json(dadosFormatados);
        } catch (erro) {
            console.error(erro);
            res.status(500).json({ erro: 'Erro ao buscar o setup.' });
        }
    },

    atualizarSetup: async (req, res) => {
        try {
            const id = parseId(req.params.id);
            if (!id) {
                return res.status(404).json({ erro: 'Setup não encontrado para atualização.' });
            }
            const { nomeSetup, carId, scoreFinal, geradoPorIa, explicacaoIa, ...dados } = req.body;

            if (!nomeSetup) {
                return res.status(400).json({ erro: 'O nome do setup é obrigatório.' });
            }

            const info = await query(`
                UPDATE setups
                SET "nomeSetup" = $1, "dadosJson" = $2, "carId" = $3, "estiloPilotagem" = $4, "scoreFinal" = $5, "geradoPorIa" = $6, "explicacaoIa" = $7
                WHERE id = $8
            `, [
                String(nomeSetup).trim(),
                JSON.stringify(dados),
                carId ? Number(carId) : null,
                dados.estiloPilotagem || 'Circuito e Rua',
                scoreFinal ? Number(scoreFinal) : 0,
                geradoPorIa ? 1 : 0,
                explicacaoIa || '',
                id
            ]);

            if (info.rowCount === 0) {
                return res.status(404).json({ erro: 'Setup não encontrado para atualização.' });
            }

            res.status(200).json({ mensagem: 'Setup atualizado com sucesso' });
        } catch (erro) {
            console.error(erro);
            res.status(500).json({ erro: 'Erro ao atualizar o setup.' });
        }
    },

    deletarSetup: async (req, res) => {
        try {
            const id = parseId(req.params.id);
            if (!id) {
                return res.status(404).json({ erro: 'Setup não encontrado para exclusão.' });
            }
            const info = await query('DELETE FROM setups WHERE id = $1', [id]);

            if (info.rowCount === 0) {
                return res.status(404).json({ erro: 'Setup não encontrado para exclusão.' });
            }

            res.status(200).json({ mensagem: 'Setup deletado com sucesso' });
        } catch (erro) {
            console.error(erro);
            res.status(500).json({ erro: 'Erro ao deletar o setup.' });
        }
    },

    exportarSetup: async (req, res) => {
        try {
            const id = parseId(req.params.id);
            if (!id) {
                return res.status(404).json({ erro: 'Setup não encontrado.' });
            }
            const resultado = await query('SELECT * FROM setups WHERE id = $1', [id]);
            const setup = resultado.rows[0];

            if (!setup) {
                return res.status(404).json({ erro: 'Setup não encontrado.' });
            }

            const dadosExportacao = {
                nome: setup.nomeSetup,
                carId: setup.carId,
                estiloPilotagem: setup.estiloPilotagem,
                scoreFinal: setup.scoreFinal,
                explicacaoIa: setup.explicacaoIa || '',
                configuracoes: JSON.parse(setup.dadosJson),
                dataExportacao: new Date().toISOString()
            };

            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Content-Disposition', `attachment; filename=setup_${setup.nomeSetup.replace(/[^a-z0-9_-]/gi, '_')}.json`);

            res.status(200).send(JSON.stringify(dadosExportacao, null, 2));
        } catch (erro) {
            console.error(erro);
            res.status(500).json({ erro: 'Erro ao exportar o setup.' });
        }
    }
};

module.exports = setupController;
