/**
 * Controller de Logos de Fabricantes Automotivas
 * Fornece SVGs vetoriais de alta fidelidade e detecção automática de marcas.
 */

const LOGOS_SVG = {
    audi: {
        nome: 'Audi',
        cor: '#d90429',
        svg: `<svg viewBox="0 0 120 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="28" cy="24" r="16"/>
            <circle cx="48" cy="24" r="16"/>
            <circle cx="68" cy="24" r="16"/>
            <circle cx="88" cy="24" r="16"/>
        </svg>`
    },
    bmw: {
        nome: 'BMW',
        cor: '#0066b1',
        svg: `<svg viewBox="0 0 100 100" fill="currentColor">
            <circle cx="50" cy="50" r="46" fill="#111" stroke="currentColor" stroke-width="4"/>
            <circle cx="50" cy="50" r="34" fill="#0066b1"/>
            <path d="M50 16 A34 34 0 0 1 84 50 L50 50 Z" fill="#ffffff"/>
            <path d="M50 50 L16 50 A34 34 0 0 1 50 16 Z" fill="#0066b1"/>
            <path d="M50 50 L84 50 A34 34 0 0 1 50 84 Z" fill="#0066b1"/>
            <path d="M16 50 L50 50 L50 84 A34 34 0 0 1 16 50 Z" fill="#ffffff"/>
        </svg>`
    },
    porsche: {
        nome: 'Porsche',
        cor: '#b11226',
        svg: `<svg viewBox="0 0 100 100" fill="currentColor">
            <path d="M22 18 L78 18 Q82 52 70 78 Q50 94 50 94 Q50 94 30 78 Q18 52 22 18 Z" fill="#b11226" stroke="#fbbf24" stroke-width="3"/>
            <path d="M50 24 L50 86" stroke="#fbbf24" stroke-width="2"/>
            <path d="M30 46 L70 46" stroke="#fbbf24" stroke-width="2"/>
            <circle cx="50" cy="50" r="10" fill="#fbbf24"/>
        </svg>`
    },
    ferrari: {
        nome: 'Ferrari',
        cor: '#ff2800',
        svg: `<svg viewBox="0 0 100 100" fill="currentColor">
            <path d="M24 16 L76 16 L70 82 L50 92 L30 82 Z" fill="#ffea00" stroke="#ff2800" stroke-width="3"/>
            <path d="M24 16 L76 16 L76 22 L24 22 Z" fill="#009246"/>
            <path d="M42 22 L58 22 L58 26 L42 26 Z" fill="#ffffff"/>
            <path d="M50 36 C46 40 44 48 48 56 C44 58 42 66 50 74 C54 68 56 60 54 54 C58 48 56 40 50 36 Z" fill="#111111"/>
        </svg>`
    },
    lamborghini: {
        nome: 'Lamborghini',
        cor: '#d4af37',
        svg: `<svg viewBox="0 0 100 100" fill="currentColor">
            <polygon points="50,14 86,28 78,84 50,94 22,84 14,28" fill="#111" stroke="#d4af37" stroke-width="3"/>
            <path d="M38 48 Q50 36 62 48 Q50 68 38 48 Z" fill="#d4af37"/>
        </svg>`
    },
    mclaren: {
        nome: 'McLaren',
        cor: '#ff8000',
        svg: `<svg viewBox="0 0 120 60" fill="currentColor">
            <path d="M20 40 C35 22 75 14 100 24 C82 24 55 28 38 42 C30 48 24 46 20 40 Z" fill="#ff8000"/>
        </svg>`
    },
    mercedes: {
        nome: 'Mercedes-Benz',
        cor: '#00a3e0',
        svg: `<svg viewBox="0 0 100 100" fill="currentColor">
            <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" stroke-width="4"/>
            <polygon points="50,14 47,49 53,49" fill="currentColor"/>
            <polygon points="20,68 48,48 51,53" fill="currentColor"/>
            <polygon points="80,68 52,48 49,53" fill="currentColor"/>
        </svg>`
    },
    nissan: {
        nome: 'Nissan',
        cor: '#c00000',
        svg: `<svg viewBox="0 0 120 70" fill="currentColor">
            <circle cx="60" cy="35" r="28" fill="none" stroke="currentColor" stroke-width="4"/>
            <rect x="18" y="27" width="84" height="16" rx="3" fill="#111" stroke="currentColor" stroke-width="3"/>
            <text x="60" y="39" font-family="sans-serif" font-weight="bold" font-size="9" fill="currentColor" text-anchor="middle">NISSAN</text>
        </svg>`
    },
    toyota: {
        nome: 'Toyota',
        cor: '#eb0a1e',
        svg: `<svg viewBox="0 0 120 80" fill="currentColor">
            <ellipse cx="60" cy="40" rx="52" ry="34" fill="none" stroke="currentColor" stroke-width="5"/>
            <ellipse cx="60" cy="34" rx="32" ry="18" fill="none" stroke="currentColor" stroke-width="5"/>
            <ellipse cx="60" cy="46" rx="14" ry="24" fill="none" stroke="currentColor" stroke-width="5"/>
        </svg>`
    },
    honda: {
        nome: 'Honda',
        cor: '#e40521',
        svg: `<svg viewBox="0 0 100 100" fill="currentColor">
            <rect x="16" y="16" width="68" height="68" rx="12" fill="none" stroke="currentColor" stroke-width="5"/>
            <path d="M30 26 L38 74 L46 74 L46 54 L54 54 L54 74 L62 74 L70 26 L60 26 L56 46 L44 46 L40 26 Z" fill="currentColor"/>
        </svg>`
    },
    ford: {
        nome: 'Ford',
        cor: '#002c6c',
        svg: `<svg viewBox="0 0 120 60" fill="currentColor">
            <ellipse cx="60" cy="30" rx="54" ry="24" fill="#002c6c" stroke="#ffffff" stroke-width="3"/>
            <text x="60" y="37" font-family="serif" font-style="italic" font-weight="bold" font-size="18" fill="#ffffff" text-anchor="middle">Ford</text>
        </svg>`
    },
    chevrolet: {
        nome: 'Chevrolet',
        cor: '#c5a059',
        svg: `<svg viewBox="0 0 120 60" fill="currentColor">
            <polygon points="15,22 105,22 105,38 15,38" fill="#c5a059"/>
            <polygon points="45,10 75,10 75,50 45,50" fill="#c5a059"/>
        </svg>`
    },
    dodge: {
        nome: 'Dodge',
        cor: '#ba0c2f',
        svg: `<svg viewBox="0 0 120 50" fill="currentColor">
            <text x="50" y="32" font-family="sans-serif" font-weight="900" font-size="16" fill="currentColor" text-anchor="middle" letter-spacing="2">DODGE</text>
            <polygon points="85,14 91,14 83,34 77,34" fill="#ba0c2f"/>
            <polygon points="95,14 101,14 93,34 87,34" fill="#ba0c2f"/>
        </svg>`
    },
    volkswagen: {
        nome: 'Volkswagen',
        cor: '#001e50',
        svg: `<svg viewBox="0 0 100 100" fill="currentColor">
            <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" stroke-width="4"/>
            <circle cx="50" cy="50" r="38" fill="none" stroke="currentColor" stroke-width="2"/>
            <path d="M30 30 L44 70 L56 70 L70 30 L60 30 L50 60 L40 30 Z" fill="currentColor"/>
            <path d="M40 30 L50 50 L60 30" fill="none" stroke="currentColor" stroke-width="3"/>
        </svg>`
    },
    subaru: {
        nome: 'Subaru',
        cor: '#00205b',
        svg: `<svg viewBox="0 0 120 80" fill="currentColor">
            <ellipse cx="60" cy="40" rx="50" ry="32" fill="#00205b" stroke="#ffffff" stroke-width="3"/>
            <circle cx="48" cy="36" r="8" fill="#ffdd00"/>
            <circle cx="68" cy="30" r="5" fill="#ffdd00"/>
            <circle cx="80" cy="34" r="5" fill="#ffdd00"/>
            <circle cx="64" cy="46" r="4.5" fill="#ffdd00"/>
            <circle cx="76" cy="48" r="4.5" fill="#ffdd00"/>
            <circle cx="86" cy="46" r="4" fill="#ffdd00"/>
        </svg>`
    },
    mitsubishi: {
        nome: 'Mitsubishi',
        cor: '#e60012',
        svg: `<svg viewBox="0 0 100 90" fill="#e60012">
            <polygon points="50,10 65,36 50,62 35,36"/>
            <polygon points="50,62 65,88 35,88 20,62"/>
            <polygon points="50,62 65,88 95,88 80,62"/>
        </svg>`
    },
    astonmartin: {
        nome: 'Aston Martin',
        cor: '#00594f',
        svg: `<svg viewBox="0 0 120 50" fill="currentColor">
            <path d="M10 30 Q40 10 60 26 Q80 10 110 30 Q75 24 60 36 Q45 24 10 30 Z" fill="none" stroke="currentColor" stroke-width="3"/>
            <rect x="42" y="24" width="36" height="12" rx="2" fill="#00594f"/>
            <text x="60" y="32" font-family="sans-serif" font-size="4.5" font-weight="bold" fill="#ffffff" text-anchor="middle">ASTON MARTIN</text>
        </svg>`
    }
};

/**
 * Extrai a fabricante automotiva a partir do nome do carro
 * @param {string} nomeCarro 
 * @returns {string} chave da marca (ou 'generic')
 */
function identificarMarca(nomeCarro = '') {
    const texto = String(nomeCarro).toLowerCase();
    const marcasConhecidas = [
        { chave: 'audi', regex: /\baudi\b/i },
        { chave: 'bmw', regex: /\bbmw\b/i },
        { chave: 'porsche', regex: /\bporsche\b/i },
        { chave: 'ferrari', regex: /\bferrari\b/i },
        { chave: 'lamborghini', regex: /\blamborghini\b/i },
        { chave: 'mclaren', regex: /\bmclaren\b/i },
        { chave: 'mercedes', regex: /\b(mercedes|mercedes-benz|amg)\b/i },
        { chave: 'nissan', regex: /\bnissan\b/i },
        { chave: 'toyota', regex: /\btoyota\b/i },
        { chave: 'honda', regex: /\bhonda\b/i },
        { chave: 'ford', regex: /\bford\b/i },
        { chave: 'chevrolet', regex: /\b(chevrolet|chevy|corvette|camaro)\b/i },
        { chave: 'dodge', regex: /\b(dodge|viper|hellcat)\b/i },
        { chave: 'volkswagen', regex: /\b(volkswagen|vw|golf)\b/i },
        { chave: 'subaru', regex: /\b(subaru|wrx|sti)\b/i },
        { chave: 'mitsubishi', regex: /\b(mitsubishi|evo|lancer)\b/i },
        { chave: 'astonmartin', regex: /\b(aston martin|aston)\b/i }
    ];

    for (const m of marcasConhecidas) {
        if (m.regex.test(texto)) return m.chave;
    }
    return 'generic';
}

const brandLogoController = {
    /**
     * Endpoint para buscar logo por marca ou nome de carro
     * GET /api/brand-logo?query=Audi+RS+3
     */
    buscarLogo: (req, res) => {
        try {
            const query = req.query.query || req.query.brand || req.params.brand || '';
            const chave = identificarMarca(query);
            const dadosMarca = LOGOS_SVG[chave];

            if (dadosMarca) {
                return res.status(200).json({
                    encontrado: true,
                    marca: dadosMarca.nome,
                    chave,
                    cor: dadosMarca.cor,
                    svg: dadosMarca.svg,
                    cdnUrl: `https://cdn.simpleicons.org/${chave}/ffffff`
                });
            }

            // Fallback Genérico para marcas não catalogadas
            return res.status(200).json({
                encontrado: false,
                marca: query || 'Veículo Esportivo',
                chave: 'generic',
                cor: '#3b82f6',
                svg: `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4">
                    <circle cx="50" cy="50" r="42"/>
                    <path d="M30 60 L50 30 L70 60 Z"/>
                </svg>`,
                cdnUrl: null
            });
        } catch (erro) {
            console.error('Erro na API de Brand Logo:', erro);
            res.status(500).json({ erro: 'Falha ao buscar logo da montadora.' });
        }
    },

    /**
     * Endpoint direto para servir SVG bruto
     * GET /api/brand-logo/raw/:brand
     */
    servirSvgBruto: (req, res) => {
        const brand = (req.params.brand || '').toLowerCase();
        const item = LOGOS_SVG[brand];
        res.setHeader('Content-Type', 'image/svg+xml');
        if (item) {
            return res.send(item.svg);
        }
        res.send(`<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="#fff" stroke-width="4"><circle cx="50" cy="50" r="42"/></svg>`);
    },

    identificarMarca
};

module.exports = brandLogoController;
