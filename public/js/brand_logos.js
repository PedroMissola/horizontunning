/**
 * BrandLogos - Utilitário Frontend para Detecção e Renderização de Logos de Marcas Automotivas
 * Estilo técnico monocromático neutro (Preto / Cinza / Branco).
 */
const BrandLogos = {
    cache: {},

    detectarChave(nomeCarro = '') {
        const t = String(nomeCarro).toLowerCase();
        if (/\baudi\b/i.test(t)) return 'audi';
        if (/\bbmw\b/i.test(t)) return 'bmw';
        if (/\bporsche\b/i.test(t)) return 'porsche';
        if (/\bferrari\b/i.test(t)) return 'ferrari';
        if (/\blamborghini\b/i.test(t)) return 'lamborghini';
        if (/\bmclaren\b/i.test(t)) return 'mclaren';
        if (/\b(mercedes|mercedes-benz|amg)\b/i.test(t)) return 'mercedes';
        if (/\bnissan\b/i.test(t)) return 'nissan';
        if (/\btoyota\b/i.test(t)) return 'toyota';
        if (/\bhonda\b/i.test(t)) return 'honda';
        if (/\bford\b/i.test(t)) return 'ford';
        if (/\b(chevrolet|chevy|corvette|camaro)\b/i.test(t)) return 'chevrolet';
        if (/\b(dodge|viper|hellcat)\b/i.test(t)) return 'dodge';
        if (/\b(volkswagen|vw|golf)\b/i.test(t)) return 'volkswagen';
        if (/\b(subaru|wrx|sti)\b/i.test(t)) return 'subaru';
        if (/\b(mitsubishi|evo|lancer)\b/i.test(t)) return 'mitsubishi';
        if (/\b(aston martin|aston)\b/i.test(t)) return 'astonmartin';
        return 'generic';
    },

    obterSvg(chave) {
        const svgs = {
            audi: `<svg viewBox="0 0 120 48" class="w-full h-full text-neutral-200 fill-none stroke-current" stroke-width="3.5" stroke-linecap="round"><circle cx="28" cy="24" r="16"/><circle cx="48" cy="24" r="16"/><circle cx="68" cy="24" r="16"/><circle cx="88" cy="24" r="16"/></svg>`,
            bmw: `<svg viewBox="0 0 100 100" class="w-full h-full fill-current"><circle cx="50" cy="50" r="46" fill="#111" stroke="#a3a3a3" stroke-width="4"/><circle cx="50" cy="50" r="34" fill="#404040"/><path d="M50 16 A34 34 0 0 1 84 50 L50 50 Z" fill="#f5f5f5"/><path d="M50 50 L16 50 A34 34 0 0 1 50 16 Z" fill="#525252"/><path d="M50 50 L84 50 A34 34 0 0 1 50 84 Z" fill="#525252"/><path d="M16 50 L50 50 L50 84 A34 34 0 0 1 16 50 Z" fill="#f5f5f5"/></svg>`,
            porsche: `<svg viewBox="0 0 100 100" class="w-full h-full fill-current"><path d="M22 18 L78 18 Q82 52 70 78 Q50 94 50 94 Q50 94 30 78 Q18 52 22 18 Z" fill="#171717" stroke="#d4d4d4" stroke-width="3"/><path d="M50 24 L50 86" stroke="#a3a3a3" stroke-width="2"/><path d="M30 46 L70 46" stroke="#a3a3a3" stroke-width="2"/><circle cx="50" cy="50" r="10" fill="#d4d4d4"/></svg>`,
            ferrari: `<svg viewBox="0 0 100 100" class="w-full h-full fill-current"><path d="M24 16 L76 16 L70 82 L50 92 L30 82 Z" fill="#171717" stroke="#d4d4d4" stroke-width="3"/><path d="M24 16 L76 16 L76 22 L24 22 Z" fill="#525252"/><path d="M50 36 C46 40 44 48 48 56 C44 58 42 66 50 74 C54 68 56 60 54 54 C58 48 56 40 50 36 Z" fill="#e5e5e5"/></svg>`,
            lamborghini: `<svg viewBox="0 0 100 100" class="w-full h-full fill-current"><polygon points="50,14 86,28 78,84 50,94 22,84 14,28" fill="#111" stroke="#d4d4d4" stroke-width="3"/><path d="M38 48 Q50 36 62 48 Q50 68 38 48 Z" fill="#d4d4d4"/></svg>`,
            mclaren: `<svg viewBox="0 0 120 60" class="w-full h-full fill-current text-neutral-200"><path d="M20 40 C35 22 75 14 100 24 C82 24 55 28 38 42 C30 48 24 46 20 40 Z" fill="currentColor"/></svg>`,
            mercedes: `<svg viewBox="0 0 100 100" class="w-full h-full fill-current text-neutral-200"><circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" stroke-width="4"/><polygon points="50,14 47,49 53,49" fill="currentColor"/><polygon points="20,68 48,48 51,53" fill="currentColor"/><polygon points="80,68 52,48 49,53" fill="currentColor"/></svg>`,
            nissan: `<svg viewBox="0 0 120 70" class="w-full h-full fill-current text-neutral-300"><circle cx="60" cy="35" r="28" fill="none" stroke="currentColor" stroke-width="4"/><rect x="18" y="27" width="84" height="16" rx="3" fill="#111" stroke="currentColor" stroke-width="3"/><text x="60" y="39" font-family="sans-serif" font-weight="bold" font-size="9" fill="#f5f5f5" text-anchor="middle">NISSAN</text></svg>`,
            toyota: `<svg viewBox="0 0 120 80" class="w-full h-full fill-current text-neutral-200"><ellipse cx="60" cy="40" rx="52" ry="34" fill="none" stroke="currentColor" stroke-width="5"/><ellipse cx="60" cy="34" rx="32" ry="18" fill="none" stroke="currentColor" stroke-width="5"/><ellipse cx="60" cy="46" rx="14" ry="24" fill="none" stroke="currentColor" stroke-width="5"/></svg>`,
            honda: `<svg viewBox="0 0 100 100" class="w-full h-full fill-current text-neutral-200"><rect x="16" y="16" width="68" height="68" rx="12" fill="none" stroke="currentColor" stroke-width="5"/><path d="M30 26 L38 74 L46 74 L46 54 L54 54 L54 74 L62 74 L70 26 L60 26 L56 46 L44 46 L40 26 Z" fill="currentColor"/></svg>`,
            ford: `<svg viewBox="0 0 120 60" class="w-full h-full fill-current"><ellipse cx="60" cy="30" rx="54" ry="24" fill="#171717" stroke="#a3a3a3" stroke-width="2.5"/><text x="60" y="37" font-family="serif" font-style="italic" font-weight="bold" font-size="18" fill="#f5f5f5" text-anchor="middle">Ford</text></svg>`,
            chevrolet: `<svg viewBox="0 0 120 60" class="w-full h-full fill-current text-neutral-300"><polygon points="15,22 105,22 105,38 15,38" fill="currentColor"/><polygon points="45,10 75,10 75,50 45,50" fill="currentColor"/></svg>`,
            dodge: `<svg viewBox="0 0 120 50" class="w-full h-full fill-current"><text x="46" y="32" font-family="sans-serif" font-weight="900" font-size="16" fill="#f5f5f5" text-anchor="middle" letter-spacing="1">DODGE</text><polygon points="85,14 91,14 83,34 77,34" fill="#a3a3a3"/><polygon points="95,14 101,14 93,34 87,34" fill="#a3a3a3"/></svg>`,
            volkswagen: `<svg viewBox="0 0 100 100" class="w-full h-full fill-current text-neutral-200"><circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="50" cy="50" r="38" fill="none" stroke="currentColor" stroke-width="2"/><path d="M30 30 L44 70 L56 70 L70 30 L60 30 L50 60 L40 30 Z" fill="currentColor"/><path d="M40 30 L50 50 L60 30" fill="none" stroke="currentColor" stroke-width="3"/></svg>`,
            subaru: `<svg viewBox="0 0 120 80" class="w-full h-full fill-current"><ellipse cx="60" cy="40" rx="50" ry="32" fill="#171717" stroke="#a3a3a3" stroke-width="2.5"/><circle cx="48" cy="36" r="8" fill="#e5e5e5"/><circle cx="68" cy="30" r="5" fill="#e5e5e5"/><circle cx="80" cy="34" r="5" fill="#e5e5e5"/><circle cx="64" cy="46" r="4.5" fill="#e5e5e5"/><circle cx="76" cy="48" r="4.5" fill="#e5e5e5"/><circle cx="86" cy="46" r="4" fill="#e5e5e5"/></svg>`,
            mitsubishi: `<svg viewBox="0 0 100 90" class="w-full h-full fill-current text-neutral-200"><polygon points="50,10 65,36 50,62 35,36"/><polygon points="50,62 65,88 35,88 20,62"/><polygon points="50,62 65,88 95,88 80,62"/></svg>`,
            astonmartin: `<svg viewBox="0 0 120 50" class="w-full h-full fill-current text-neutral-200"><path d="M10 30 Q40 10 60 26 Q80 10 110 30 Q75 24 60 36 Q45 24 10 30 Z" fill="none" stroke="currentColor" stroke-width="3"/><rect x="42" y="24" width="36" height="12" rx="2" fill="#262626"/><text x="60" y="32" font-family="sans-serif" font-size="4.5" font-weight="bold" fill="#f5f5f5" text-anchor="middle">ASTON MARTIN</text></svg>`,
            generic: `<svg viewBox="0 0 100 100" class="w-full h-full fill-none stroke-current text-neutral-300" stroke-width="4"><circle cx="50" cy="50" r="42"/><polygon points="50,22 75,68 25,68"/></svg>`
        };
        return svgs[chave] || svgs.generic;
    },

    renderBadge(nomeCarro, tamanho = 'md') {
        const chave = this.detectarChave(nomeCarro);
        const svg = this.obterSvg(chave);

        const classesTamanho = {
            sm: 'w-7 h-7 p-1',
            md: 'w-9 h-9 p-1.5',
            lg: 'w-12 h-12 p-2'
        };

        const dim = classesTamanho[tamanho] || classesTamanho.md;
        return `
            <div class="${dim} bg-neutral-900 rounded border border-neutral-700 flex items-center justify-center flex-shrink-0" title="Montadora: ${chave.toUpperCase()}">
                ${svg}
            </div>
        `;
    }
};

window.BrandLogos = BrandLogos;
