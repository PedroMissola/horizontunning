/**
 * Metadados de SEO por página/visão do Horizon Tuning.
 *
 * Fonte única de verdade: o servidor usa este mapa para renderizar <title>, description,
 * robots, Open Graph, Twitter Card, canonical e JSON-LD de cada rota, e o injeta no HTML
 * para que a navegação client-side (navegarPara) atualize o título sem duplicar textos.
 *
 * Os textos descrevem apenas funcionalidades realmente visíveis na interface.
 */

const NOME_SITE = 'Horizon Tuning';

const PAGINAS = {
    landing: {
        caminho: '/',
        titulo: 'Horizon Tuning — Engenharia e Telemetria de Setups',
        descricao: 'Calibre, audite e valide setups de veículos com motor de cálculo físico, telemetria técnica e agente de engenharia IA.',
        nomeCurto: 'Página inicial',
        indexavel: true
    },
    cockpit: {
        caminho: '/bancada',
        titulo: 'Cockpit de Telemetria e Diagramas Técnicos | Horizon Tuning',
        descricao: 'Visão geral do setup do veículo ativo: índice de saúde técnica, tempos de 0 a 97 e 0 a 161 km/h, grip mecânico, downforce, diagramas de suspensão, aerodinâmica e transmissão e gráficos de tração.',
        nomeCurto: 'Cockpit e Visão Geral',
        indexavel: true
    },
    tuning: {
        caminho: '/tuning.html',
        titulo: 'Tuning Manual e Limites Mínimos e Máximos | Horizon Tuning',
        descricao: 'Ajuste pressão dos pneus, cambagem, convergência, caster, molas, barras estabilizadoras, amortecedores, aerodinâmica, freios e diferenciais, com ficha técnica base e limites mínimos e máximos validados por peça.',
        nomeCurto: 'Tuning e Limites',
        indexavel: true
    },
    auditoria: {
        caminho: '/audit_dashboard.html',
        titulo: 'Auditoria de Pista e Saúde Dinâmica do Setup | Horizon Tuning',
        descricao: 'Eficiência por subsistema, curva de eficiência de rolagem do chassi, envelope de utilização dos limites configurados e diagnósticos técnicos com recomendações para o setup ativo.',
        nomeCurto: 'Auditoria de Pista e Saúde',
        indexavel: true
    },
    // Páginas de dados pessoais e configuração: acessíveis, porém não indexáveis.
    garagem: {
        caminho: '/garage.html',
        titulo: 'Garagem de Veículos e Setups Salvos | Horizon Tuning',
        descricao: 'Gerenciamento dos veículos cadastrados e da biblioteca de setups salvos: salvar, carregar, exportar em JSON e excluir setups do veículo ativo.',
        nomeCurto: 'Garagem e Setups Salvos',
        indexavel: false
    },
    agente: {
        caminho: '/agent_config.html',
        titulo: 'Configuração do Agente de Engenharia IA | Horizon Tuning',
        descricao: 'Parâmetros do agente de engenharia por inteligência artificial: perfil técnico, temperatura de inferência, critério prioritário de otimização e credenciais do modelo.',
        nomeCurto: 'Configuração do Agente IA',
        indexavel: false
    }
};

const ROTA_PARA_VISAO = Object.fromEntries(
    Object.entries(PAGINAS).map(([visao, p]) => [p.caminho, visao])
);

/**
 * URL pública definitiva (ex.: https://exemplo.com). Sem ela, canonical, og:url, og:image,
 * JSON-LD e sitemap não são emitidos, para não publicar endereços inventados.
 */
function obterUrlBase() {
    const bruto = String(process.env.PUBLIC_BASE_URL || '').trim();
    if (!/^https?:\/\/[^\s/]+/i.test(bruto)) return null;
    return bruto.replace(/\/+$/, '');
}

function escaparAtributo(texto) {
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function jsonSeguroParaScript(obj) {
    return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function gerarBlocoSeo(visao) {
    const pagina = PAGINAS[visao] || PAGINAS.cockpit;
    const base = obterUrlBase();
    const url = base ? base + pagina.caminho : null;
    const a = escaparAtributo;

    const linhas = [
        `<title>${a(pagina.titulo)}</title>`,
        `<meta name="description" content="${a(pagina.descricao)}">`,
        `<meta name="robots" content="${pagina.indexavel ? 'index, follow' : 'noindex, follow'}">`,
        `<meta property="og:site_name" content="${NOME_SITE}">`,
        `<meta property="og:type" content="website">`,
        `<meta property="og:locale" content="pt_BR">`,
        `<meta property="og:title" content="${a(pagina.titulo)}">`,
        `<meta property="og:description" content="${a(pagina.descricao)}">`,
        `<meta name="twitter:card" content="summary">`,
        `<meta name="twitter:title" content="${a(pagina.titulo)}">`,
        `<meta name="twitter:description" content="${a(pagina.descricao)}">`
    ];

    if (base) {
        const imagem = `${base}/assets/favicon/android-chrome-512x512.png`;
        linhas.push(
            `<link rel="canonical" href="${a(url)}">`,
            `<meta property="og:url" content="${a(url)}">`,
            `<meta property="og:image" content="${a(imagem)}">`,
            `<meta property="og:image:type" content="image/png">`,
            `<meta property="og:image:width" content="512">`,
            `<meta property="og:image:height" content="512">`,
            `<meta property="og:image:alt" content="Ícone do Horizon Tuning: mostrador de velocímetro">`,
            `<meta name="twitter:image" content="${a(imagem)}">`,
            `<meta name="twitter:image:alt" content="Ícone do Horizon Tuning: mostrador de velocímetro">`
        );

        const grafo = [
            {
                '@type': 'WebSite',
                '@id': `${base}/#website`,
                url: `${base}/`,
                name: NOME_SITE,
                inLanguage: 'pt-BR'
            },
            {
                '@type': 'WebPage',
                '@id': `${url}#webpage`,
                url,
                name: pagina.titulo,
                description: pagina.descricao,
                inLanguage: 'pt-BR',
                isPartOf: { '@id': `${base}/#website` }
            }
        ];
        if (visao !== 'cockpit' && PAGINAS[visao]) {
            grafo.push({
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: PAGINAS.cockpit.nomeCurto, item: `${base}/` },
                    { '@type': 'ListItem', position: 2, name: pagina.nomeCurto, item: url }
                ]
            });
        }
        linhas.push(`<script type="application/ld+json">${jsonSeguroParaScript({ '@context': 'https://schema.org', '@graph': grafo })}</script>`);
    }

    // Mapa enxuto para a navegação client-side atualizar título e descrição sem duplicar textos
    const mapaCliente = Object.fromEntries(
        Object.entries(PAGINAS).map(([v, p]) => [v, { titulo: p.titulo, descricao: p.descricao }])
    );
    linhas.push(`<script type="application/json" id="seo-paginas">${jsonSeguroParaScript(mapaCliente)}</script>`);

    return linhas.join('\n    ');
}

function gerarRobotsTxt() {
    const base = obterUrlBase();
    const linhas = [
        'User-agent: *',
        'Allow: /',
        ''
    ];
    if (base) linhas.push(`Sitemap: ${base}/sitemap.xml`, '');
    return linhas.join('\n');
}

function gerarSitemapXml() {
    const base = obterUrlBase();
    if (!base) return null;
    const urls = Object.values(PAGINAS)
        .filter(p => p.indexavel)
        .map(p => `  <url>\n    <loc>${escaparAtributo(base + p.caminho)}</loc>\n  </url>`)
        .join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

module.exports = {
    PAGINAS,
    ROTA_PARA_VISAO,
    obterUrlBase,
    gerarBlocoSeo,
    gerarRobotsTxt,
    gerarSitemapXml
};
