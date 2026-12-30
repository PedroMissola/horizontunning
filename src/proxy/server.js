/**
 * Reverse proxy do Horizon Tuning.
 *
 * É o único ponto público do app: recebe o tráfego na porta da plataforma
 * e encaminha para o serviço interno certo, sem alterar o caminho original.
 *
 *   /api/gemini/*            -> api-motor
 *   /api/setups|cars|limits|data2 -> api-banco
 *   todo o resto             -> frontend
 */

const http = require('http');

const ROTAS_MOTOR = /^\/api\/gemini(\/|$)/;
const ROTAS_BANCO = /^\/api\/(setups|cars|limits|data2)(\/|$)/;

function escolherServico(caminho) {
    if (ROTAS_MOTOR.test(caminho)) return 'api-motor';
    if (ROTAS_BANCO.test(caminho)) return 'api-banco';
    return 'frontend';
}

function criarProxy(portas) {
    return http.createServer((req, res) => {
        // Cabeçalhos de Segurança HTTP e Integridade (valem para todas as respostas)
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'SAMEORIGIN');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

        const servico = escolherServico(req.url || '/');
        const porta = portas[servico];

        if (!porta) {
            res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({ erro: 'Serviço interno não configurado.' }));
        }

        const cabecalhos = { ...req.headers };
        cabecalhos.host = `127.0.0.1:${porta}`;
        if (req.headers.host) cabecalhos['x-forwarded-host'] = req.headers.host;
        cabecalhos['x-forwarded-proto'] = req.headers['x-forwarded-proto'] || 'http';
        const ipCliente = req.socket.remoteAddress;
        if (ipCliente) {
            cabecalhos['x-forwarded-for'] = req.headers['x-forwarded-for']
                ? `${req.headers['x-forwarded-for']}, ${ipCliente}`
                : ipCliente;
        }

        const encaminhada = http.request({
            hostname: '127.0.0.1',
            port: porta,
            path: req.url,
            method: req.method,
            headers: cabecalhos
        }, resposta => {
            res.writeHead(resposta.statusCode || 502, resposta.headers);
            resposta.pipe(res);
        });

        encaminhada.on('error', erro => {
            console.error(`[HORIZON TUNING] Falha ao encaminhar ${req.method} ${req.url} para ${servico}:`, erro.message);
            if (!res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
            }
            res.end(JSON.stringify({ erro: 'Serviço temporariamente indisponível.' }));
        });

        req.on('aborted', () => encaminhada.destroy());
        req.pipe(encaminhada);
    });
}

module.exports = { criarProxy, escolherServico };
