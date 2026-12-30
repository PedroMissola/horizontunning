require('dotenv').config();

/**
 * Horizon Tuning — ponto de entrada.
 *
 * O sistema é dividido em quatro serviços que rodam neste mesmo app:
 *
 *   src/proxy/server.js       reverse proxy público (porta da plataforma)
 *   src/frontend/server.js    site, SEO por rota, estáticos e logos (porta interna)
 *   src/api-banco/server.js   setups, carros e limites no SQLite (porta interna)
 *   src/api-motor/server.js   motor de tunagem e agente Gemini (porta interna)
 *
 * Só o proxy escuta na porta pública; os outros três ficam em 127.0.0.1.
 */

const frontend = require('./src/frontend/server');
const apiBanco = require('./src/api-banco/server');
const apiMotor = require('./src/api-motor/server');
const { criarProxy } = require('./src/proxy/server');
const { initDatabase } = require('./src/database/db');
const { iniciarImportacaoData2 } = require('./src/database/importarData2');
const { iniciarAuth } = require('./src/lib/auth');

const PORTA_PUBLICA = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

const servicos = [
    { nome: 'frontend', app: frontend.app, porta: frontend.porta },
    { nome: 'api-banco', app: apiBanco.app, porta: apiBanco.porta },
    { nome: 'api-motor', app: apiMotor.app, porta: apiMotor.porta }
];

const portas = {};

async function iniciar() {
    try {
        await initDatabase();
    } catch (erro) {
        console.error('[HORIZON TUNING] Banco PostgreSQL indisponível na inicialização:', erro.message);
    }

    try {
        await iniciarAuth();
        console.log('[HORIZON TUNING] Autenticação (Better Auth) inicializada.');
    } catch (erro) {
        console.error('[HORIZON TUNING] Autenticação indisponível no boot:', erro.message);
    }

    // Base unificada FH6 (data2/unified_db_sql): roda em segundo plano, sem travar o boot.
    iniciarImportacaoData2();

    servicos.forEach(({ nome, app, porta }) => {
        portas[nome] = porta;
        const servidor = app.listen(porta, '127.0.0.1', () => {
            console.log(`[HORIZON TUNING] ${nome} ouvindo em 127.0.0.1:${porta}`);
        });
        servidor.on('error', erro => {
            console.error(`[HORIZON TUNING] Falha ao iniciar ${nome} na porta ${porta}:`, erro.message);
            process.exit(1);
        });
    });

    const proxy = criarProxy(portas);

    proxy.on('error', erro => {
        console.error('[HORIZON TUNING] Falha ao iniciar o reverse proxy:', erro.message);
        process.exit(1);
    });

    proxy.listen(PORTA_PUBLICA, HOST, () => {
        console.log(`[HORIZON TUNING] Reverse proxy público em http://${HOST}:${PORTA_PUBLICA}`);
    });
}

iniciar();
