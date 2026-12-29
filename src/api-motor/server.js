/**
 * Serviço da API DO MOTOR DE TUNAGEM do Horizon Tuning.
 *
 * Expõe o cálculo de setup ideal:
 *  - /api/gemini/tunning  (motor físico local + agente Gemini)
 *
 * Roda em porta interna (127.0.0.1). Quem atende o público é o reverse proxy.
 */

const express = require('express');
const geminiController = require('../controllers/geminiController');
const pipelineController = require('../controllers/pipelineController');

const app = express();

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

const router = express.Router();

// Rota do Agente Gemini de Tunagem
router.post('/gemini/tunning', geminiController.gerarSetupIdeal);

// Pipeline novo: motor determinístico + agente revisor com campos travados
router.post('/gemini/pipeline', pipelineController.executar);
router.get('/gemini/pipeline/demo', pipelineController.demo);

app.use('/api', router);

app.use((req, res, next) => {
    res.status(404).json({ erro: 'Endereço não encontrado ou rota inexistente.' });
});

app.use((erro, req, res, next) => {
    console.error('Erro interno da API do motor:', erro.stack);
    res.status(500).json({ erro: 'Ocorreu um erro interno no servidor.' });
});

module.exports = {
    app,
    porta: Number(process.env.API_MOTOR_PORT || 3103)
};
