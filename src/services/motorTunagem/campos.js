/**
 * Catálogo de campos da tunagem (Horizon Tuning).
 *
 * Cada campo é a unidade do pipeline: tem grupo, rótulo, unidade, passo,
 * casas decimais e a origem dos limites mín/máx (chaves de DEFAULT_LIMITS).
 *
 * `computavel: false` marca parâmetros de contexto (câmbio) que o motor
 * físico não calcula: eles aparecem na tela, mas ficam sempre travados.
 */

const GRUPOS = [
    { id: 'pressao', rotulo: 'Pressão dos pneus' },
    { id: 'cambio', rotulo: 'Câmbio' },
    { id: 'alinhamento', rotulo: 'Alinhamento' },
    { id: 'barras', rotulo: 'Barras estabilizadoras' },
    { id: 'molas', rotulo: 'Molas' },
    { id: 'altura', rotulo: 'Altura' },
    { id: 'amortecedores', rotulo: 'Amortecedores' },
    { id: 'aero', rotulo: 'Aerodinâmica' },
    { id: 'freios', rotulo: 'Freios' },
    { id: 'diferencial', rotulo: 'Diferencial' }
];

const CAMPOS = [
    { chave: 'pneuDianteiro', rotulo: 'Pressão dianteira', grupo: 'pressao', unidade: 'bar', dec: 2, step: 0.05, minKey: 'pneuDiantMin', maxKey: 'pneuDiantMax' },
    { chave: 'pneuTraseiro', rotulo: 'Pressão traseira', grupo: 'pressao', unidade: 'bar', dec: 2, step: 0.05, minKey: 'pneuTrasMin', maxKey: 'pneuTrasMax' },

    { chave: 'marchas', rotulo: 'Limite de marchas', grupo: 'cambio', unidade: 'marchas', dec: 0, step: 1, minFixo: 1, maxFixo: 10, computavel: false },
    { chave: 'rpmLimite', rotulo: 'Limite de giro', grupo: 'cambio', unidade: 'rpm', dec: 0, step: 100, minFixo: 1000, maxFixo: 12000, computavel: false },

    { chave: 'camberDianteiro', rotulo: 'Cambagem dianteira', grupo: 'alinhamento', unidade: '°', dec: 1, step: 0.1, minKey: 'camberDiantMin', maxKey: 'camberDiantMax' },
    { chave: 'camberTraseiro', rotulo: 'Cambagem traseira', grupo: 'alinhamento', unidade: '°', dec: 1, step: 0.1, minKey: 'camberTrasMin', maxKey: 'camberTrasMax' },
    { chave: 'toeDianteiro', rotulo: 'Convergência dianteira', grupo: 'alinhamento', unidade: '°', dec: 2, step: 0.05, minKey: 'toeDiantMin', maxKey: 'toeDiantMax' },
    { chave: 'toeTraseiro', rotulo: 'Convergência traseira', grupo: 'alinhamento', unidade: '°', dec: 2, step: 0.05, minKey: 'toeTrasMin', maxKey: 'toeTrasMax' },
    { chave: 'casterDianteiro', rotulo: 'Caster dianteiro', grupo: 'alinhamento', unidade: '°', dec: 1, step: 0.1, minKey: 'casterMin', maxKey: 'casterMax' },

    { chave: 'arbDianteira', rotulo: 'Barra dianteira', grupo: 'barras', unidade: 'escala', dec: 1, step: 0.5, minKey: 'arbDiantMin', maxKey: 'arbDiantMax' },
    { chave: 'arbTraseira', rotulo: 'Barra traseira', grupo: 'barras', unidade: 'escala', dec: 1, step: 0.5, minKey: 'arbTrasMin', maxKey: 'arbTrasMax' },

    { chave: 'molaDianteira', rotulo: 'Mola dianteira', grupo: 'molas', unidade: 'N/mm', dec: 1, step: 0.5, minKey: 'molaDiantMin', maxKey: 'molaDiantMax' },
    { chave: 'molaTraseira', rotulo: 'Mola traseira', grupo: 'molas', unidade: 'N/mm', dec: 1, step: 0.5, minKey: 'molaTrasMin', maxKey: 'molaTrasMax' },

    { chave: 'alturaDianteira', rotulo: 'Altura dianteira', grupo: 'altura', unidade: 'cm', dec: 1, step: 0.1, minKey: 'alturaDiantMin', maxKey: 'alturaDiantMax' },
    { chave: 'alturaTraseira', rotulo: 'Altura traseira', grupo: 'altura', unidade: 'cm', dec: 1, step: 0.1, minKey: 'alturaTrasMin', maxKey: 'alturaTrasMax' },

    { chave: 'retornoDianteiro', rotulo: 'Retorno dianteiro', grupo: 'amortecedores', unidade: 'escala', dec: 1, step: 0.5, minKey: 'retornoDiantMin', maxKey: 'retornoDiantMax' },
    { chave: 'retornoTraseiro', rotulo: 'Retorno traseiro', grupo: 'amortecedores', unidade: 'escala', dec: 1, step: 0.5, minKey: 'retornoTrasMin', maxKey: 'retornoTrasMax' },
    { chave: 'compDianteira', rotulo: 'Compressão dianteira', grupo: 'amortecedores', unidade: 'escala', dec: 1, step: 0.5, minKey: 'compDiantMin', maxKey: 'compDiantMax' },
    { chave: 'compTraseira', rotulo: 'Compressão traseira', grupo: 'amortecedores', unidade: 'escala', dec: 1, step: 0.5, minKey: 'compTrasMin', maxKey: 'compTrasMax' },

    { chave: 'aeroDianteira', rotulo: 'Aero dianteira', grupo: 'aero', unidade: 'kgf', dec: 1, step: 0.5, minKey: 'aeroDiantMin', maxKey: 'aeroDiantMax' },
    { chave: 'aeroTraseira', rotulo: 'Aero traseira', grupo: 'aero', unidade: 'kgf', dec: 1, step: 0.5, minKey: 'aeroTrasMin', maxKey: 'aeroTrasMax' },

    { chave: 'freioBalanco', rotulo: 'Balanço de freio (% dianteiro)', grupo: 'freios', unidade: '%', dec: 1, step: 0.5, minKey: 'freioBalancoMin', maxKey: 'freioBalancoMax' },
    { chave: 'freioPressao', rotulo: 'Pressão de freio', grupo: 'freios', unidade: '%', dec: 1, step: 0.5, minKey: 'freioPressaoMin', maxKey: 'freioPressaoMax' },

    { chave: 'diffDiantAcel', rotulo: 'Diferencial dianteiro (aceleração)', grupo: 'diferencial', unidade: '%', dec: 1, step: 1, minKey: 'diffDiantAcelMin', maxKey: 'diffDiantAcelMax', minFallback: 'diffMin', maxFallback: 'diffMax' },
    { chave: 'diffDiantDesac', rotulo: 'Diferencial dianteiro (desaceleração)', grupo: 'diferencial', unidade: '%', dec: 1, step: 1, minKey: 'diffDiantDesacMin', maxKey: 'diffDiantDesacMax', minFallback: 'diffMin', maxFallback: 'diffMax' },
    { chave: 'diffTrasAcel', rotulo: 'Diferencial traseiro (aceleração)', grupo: 'diferencial', unidade: '%', dec: 1, step: 1, minKey: 'diffTrasAcelMin', maxKey: 'diffTrasAcelMax', minFallback: 'diffMin', maxFallback: 'diffMax' },
    { chave: 'diffTrasDesac', rotulo: 'Diferencial traseiro (desaceleração)', grupo: 'diferencial', unidade: '%', dec: 1, step: 1, minKey: 'diffTrasDesacMin', maxKey: 'diffTrasDesacMax', minFallback: 'diffMin', maxFallback: 'diffMax' },
    { chave: 'diffCentro', rotulo: 'Repartição central (% traseiro)', grupo: 'diferencial', unidade: '%', dec: 1, step: 1, minKey: 'diffCentralMin', maxKey: 'diffCentralMax', minFallback: 'diffMin', maxFallback: 'diffMax' }
];

const CAMPOS_POR_CHAVE = {};
CAMPOS.forEach(c => { CAMPOS_POR_CHAVE[c.chave] = c; });

// Aliases aceitos na entrada da API (inclui os nomes do enunciado: aero_front / aero_rear)
const ALIASES = {
    aero_front: 'aeroDianteira',
    aero_rear: 'aeroTraseira',
    aero_dianteira: 'aeroDianteira',
    aero_traseira: 'aeroTraseira',
    pneu_dianteiro: 'pneuDianteiro',
    pneu_traseiro: 'pneuTraseiro',
    camber_dianteiro: 'camberDianteiro',
    camber_traseiro: 'camberTraseiro',
    toe_dianteiro: 'toeDianteiro',
    toe_traseiro: 'toeTraseiro',
    caster_dianteiro: 'casterDianteiro',
    arb_dianteira: 'arbDianteira',
    arb_traseira: 'arbTraseira',
    mola_dianteira: 'molaDianteira',
    mola_traseira: 'molaTraseira',
    altura_dianteira: 'alturaDianteira',
    altura_traseira: 'alturaTraseira',
    retorno_dianteiro: 'retornoDianteiro',
    retorno_traseiro: 'retornoTraseiro',
    comp_dianteira: 'compDianteira',
    comp_traseira: 'compTraseira',
    freio_balanco: 'freioBalanco',
    freio_pressao: 'freioPressao',
    diff_diant_acel: 'diffDiantAcel',
    diff_diant_desac: 'diffDiantDesac',
    diff_tras_acel: 'diffTrasAcel',
    diff_tras_desac: 'diffTrasDesac',
    diff_centro: 'diffCentro'
};

function resolverChave(chave) {
    if (!chave) return null;
    const k = String(chave).trim();
    if (CAMPOS_POR_CHAVE[k]) return k;
    const alias = ALIASES[k] || ALIASES[k.toLowerCase()];
    if (alias) return alias;
    // snake_case genérico -> camelCase
    const camel = k.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
    if (CAMPOS_POR_CHAVE[camel]) return camel;
    return null;
}

module.exports = { GRUPOS, CAMPOS, CAMPOS_POR_CHAVE, ALIASES, resolverChave };
