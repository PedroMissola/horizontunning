/**
 * Serviço da API DO BANCO do Horizon Tuning.
 *
 * Dono das rotas que leem e gravam no PostgreSQL (src/database/db.js):
 *  - /api/setups  (salvar, listar, buscar, atualizar, deletar, exportar)
 *  - /api/cars    (garagem e limites mínimos/máximos por veículo)
 *  - /api/limits  (limites globais e configurações do agente)
 *
 * Roda em porta interna (127.0.0.1). Quem atende o público é o reverse proxy.
 */

const express = require('express');
const setupController = require('../controllers/setupController');
const settingsController = require('../controllers/settingsController');
const carController = require('../controllers/carController');
const { iniciarImportacaoData2, statusImportacao } = require('../database/importarData2');

const app = express();

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

const router = express.Router();

// Rotas de Setups
router.post('/setups', setupController.salvarSetup);
router.get('/setups', setupController.listarSetups);
router.get('/setups/:id', setupController.buscarSetupPorId);
router.put('/setups/:id', setupController.atualizarSetup);
router.delete('/setups/:id', setupController.deletarSetup);
router.get('/setups/:id/exportar', setupController.exportarSetup);

// Rotas de Carros (Garagem PostgreSQL + Limites Mín/Máx por Veículo)
router.get('/cars', carController.listarCarros);
router.get('/cars/:id', carController.buscarCarroPorId);
router.post('/cars', carController.criarCarro);
router.put('/cars/:id', carController.atualizarCarro);
router.delete('/cars/:id', carController.deletarCarro);

// Rotas de Limites e Configurações Globais / Agente
router.get('/limits', settingsController.getLimits);
router.post('/limits', settingsController.saveLimits);

// Rotas da base unificada FH6 (data2/unified_db_sql)
router.get('/data2/status', async (req, res) => {
    try {
        const arquivos = await statusImportacao();
        res.json({ ok: true, arquivos });
    } catch (erro) {
        res.status(500).json({ ok: false, erro: erro.message });
    }
});

router.post('/data2/importar', (req, res) => {
    try {
        const { forcar = false, arquivos = null } = req.body || {};
        iniciarImportacaoData2({ forcar: Boolean(forcar), arquivos });
        res.status(202).json({
            ok: true,
            mensagem: 'Importação iniciada em segundo plano. Acompanhe em GET /api/data2/status.'
        });
    } catch (erro) {
        res.status(500).json({ ok: false, erro: erro.message });
    }
});

app.use('/api', router);

app.use((req, res, next) => {
    res.status(404).json({ erro: 'Endereço não encontrado ou rota inexistente.' });
});

app.use((erro, req, res, next) => {
    console.error('Erro interno da API do banco:', erro.stack);
    res.status(500).json({ erro: 'Ocorreu um erro interno no servidor.' });
});

module.exports = {
    app,
    porta: Number(process.env.API_BANCO_PORT || 3102)
};
