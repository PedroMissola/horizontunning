/**
 * Serviço de FRONTEND do Horizon Tuning.
 *
 * Responsável por tudo que é entregue ao navegador:
 *  - HTML com SEO on-page por rota (index.html + bloco de metadados)
 *  - robots.txt e sitemap.xml
 *  - arquivos estáticos de public/ (CSS, JS, imagens)
 *  - API de logos de montadoras (ativos estáticos, sem banco)
 *
 * Roda em porta interna (127.0.0.1). Quem atende o público é o reverse proxy.
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const {
    gerarBlocoSeo,
    gerarRobotsTxt,
    gerarSitemapXml,
    ROTA_PARA_VISAO
} = require('../seo/paginas');
const brandLogoController = require('../controllers/brandLogoController');

const app = express();
const pastaPublica = path.resolve(__dirname, '../../public');

// 1. Descoberta de Mecanismos de Busca (robots.txt e sitemap.xml)
app.get('/robots.txt', (req, res) => {
    res.type('text/plain; charset=utf-8').send(gerarRobotsTxt());
});

app.get('/sitemap.xml', (req, res) => {
    const xml = gerarSitemapXml();
    if (!xml) {
        return res.status(404).type('text/plain; charset=utf-8')
            .send('Sitemap indisponível: PUBLIC_BASE_URL não configurada no ambiente de publicação.');
    }
    res.type('application/xml; charset=utf-8').send(xml);
});

// 2. Renderização Dinâmica de Metadados e SEO On-Page por Rota
function renderizarIndexComSeo(visao, res) {
    const indexHtmlPath = path.join(pastaPublica, 'index.html');
    fs.readFile(indexHtmlPath, 'utf8', (err, html) => {
        if (err) {
            return res.status(500).send('Erro ao carregar página principal.');
        }
        const blocoSeo = gerarBlocoSeo(visao);
        const htmlComSeo = html.replace(
            /<!-- SEO_TAGS_INICIO -->[\s\S]*?<!-- SEO_TAGS_FIM -->/,
            `<!-- SEO_TAGS_INICIO -->\n    ${blocoSeo}\n    <!-- SEO_TAGS_FIM -->`
        );
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(htmlComSeo);
    });
}

// 3. Rotas HTML: landing na raiz, aplicação em /bancada
app.get('/', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(pastaPublica, 'landing.html'));
});

app.get('/landing', (req, res) => res.redirect(301, '/'));

// A Bancada 2.0 foi absorvida pela aba Tuning & Limites do app.
app.get(['/setup.html', '/setup'], (req, res) => res.redirect(301, '/bancada?visao=tuning'));

app.get(['/bancada', '/bancada/'], (req, res) => {
    const visaoQuery = req.query.visao;
    const visao = (visaoQuery && ['cockpit', 'tuning', 'auditoria', 'garagem', 'agente'].includes(visaoQuery))
        ? visaoQuery
        : 'cockpit';
    renderizarIndexComSeo(visao, res);
});

const secoesHtml = ['/audit_dashboard.html', '/garage.html', '/agent_config.html', '/tuning.html'];
secoesHtml.forEach(rotaHtml => {
    app.get(rotaHtml, (req, res) => {
        const visao = ROTA_PARA_VISAO[rotaHtml] || 'cockpit';
        renderizarIndexComSeo(visao, res);
    });
});

// Tela de autenticação (login, cadastro, verificação e redefinição de senha)
app.get(['/login', '/login.html'], (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(pastaPublica, 'login.html'));
});

// Configuração pública do frontend (chave de site do Turnstile, sem segredos)
app.get('/api/public-config', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || '' });
});

// 4. Logos de Fabricantes Automotivas (ativos estáticos do frontend)
app.get('/api/brand-logo/raw/:brand', brandLogoController.servirSvgBruto);
app.get('/api/brand-logo', brandLogoController.buscarLogo);
app.get('/api/brand-logo/:brand', brandLogoController.buscarLogo);

// 4b. Autenticação (Better Auth) e sessão atual
// Montado antes de qualquer parser de JSON: o handler do Better Auth lê o corpo bruto.
const { iniciarAuth, obterHandlerAuth, urlApp, urlBase } = require('../lib/auth');
const { requireAuth } = require('../middleware/requireAuth');

function origensPermitidas() {
    return [urlApp(), urlBase()]
        .map(origem => String(origem || '').replace(/\/+$/, ''))
        .filter(Boolean);
}

function corsAuth(req, res, next) {
    const origem = req.headers.origin;
    if (origem && origensPermitidas().includes(String(origem).replace(/\/+$/, ''))) {
        res.setHeader('Access-Control-Allow-Origin', origem);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-captcha-response');
        res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') return res.status(204).end();
    next();
}

app.all('/api/auth/*splat', corsAuth, async (req, res) => {
    try {
        await iniciarAuth();
        const handler = obterHandlerAuth();
        if (!handler) {
            res.status(503).json({ erro: 'Serviço de autenticação indisponível.' });
            return;
        }
        await handler(req, res);
    } catch (erro) {
        console.error('[auth] Falha ao processar a requisição de autenticação:', erro && erro.message ? erro.message : String(erro));
        if (!res.headersSent) res.status(500).json({ erro: 'Falha ao processar a autenticação.' });
    }
});

app.get('/api/me', corsAuth, requireAuth, (req, res) => {
    const { id, email, name, username, displayUsername, emailVerified, image, createdAt } = req.user;
    res.json({
        user: { id, email, name, username, displayUsername, emailVerified, image, createdAt },
        session: { id: req.session.id, expiresAt: req.session.expiresAt }
    });
});

// 5. Arquivos Estáticos com ETag e Cache de 1 dia (sem sobrescrever a rota raiz)
app.use(express.static(pastaPublica, {
    maxAge: '1d',
    etag: true,
    index: false
}));

// 6. Tratamento de Rotas Inexistentes e Erros
app.use((req, res, next) => {
    res.status(404).json({ erro: 'Endereço não encontrado ou rota inexistente.' });
});

app.use((erro, req, res, next) => {
    console.error('Erro interno do frontend:', erro.stack);
    res.status(500).json({ erro: 'Ocorreu um erro interno no servidor.' });
});

module.exports = {
    app,
    porta: Number(process.env.FRONTEND_PORT || 3101)
};
