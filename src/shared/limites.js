'use strict';

// Limites padrão baseados nas especificações reais do usuário
const DEFAULT_LIMITS = {
    pneuDiantMin: 1.0,
    pneuDiantMax: 3.5,
    pneuTrasMin: 1.0,
    pneuTrasMax: 3.5,
    pneuMin: 1.0,
    pneuMax: 3.5,

    camberDiantMin: -5.0,
    camberDiantMax: 5.0,
    camberTrasMin: -5.0,
    camberTrasMax: 5.0,
    camberMin: -5.0,
    camberMax: 5.0,

    toeDiantMin: -5.0,
    toeDiantMax: 5.0,
    toeTrasMin: -5.0,
    toeTrasMax: 5.0,
    toeMin: -5.0,
    toeMax: 5.0,

    casterMin: 1.0,
    casterMax: 7.0,

    arbDiantMin: 1.0,
    arbDiantMax: 65.0,
    arbTrasMin: 1.0,
    arbTrasMax: 65.0,
    arbMin: 1.0,
    arbMax: 65.0,

    molaDiantMin: 59.1,
    molaDiantMax: 295.5,
    molaTrasMin: 59.1,
    molaTrasMax: 295.5,
    molaMin: 59.1,
    molaMax: 295.5,

    alturaDiantMin: 12.1,
    alturaDiantMax: 14.8,
    alturaTrasMin: 10.8,
    alturaTrasMax: 13.5,
    alturaMin: 10.8,
    alturaMax: 14.8,

    retornoDiantMin: 1.0,
    retornoDiantMax: 20.0,
    retornoTrasMin: 1.0,
    retornoTrasMax: 20.0,
    retornoMin: 1.0,
    retornoMax: 20.0,

    compDiantMin: 1.0,
    compDiantMax: 20.0,
    compTrasMin: 1.0,
    compTrasMax: 20.0,
    compMin: 1.0,
    compMax: 20.0,

    aeroDiantMin: 94.0,
    aeroDiantMax: 179.0,
    aeroTrasMin: 112.0,
    aeroTrasMax: 219.0,
    aeroMin: 94.0,
    aeroMax: 219.0,

    freioBalancoMin: 0.0,
    freioBalancoMax: 100.0,
    freioPressaoMin: 50.0,
    freioPressaoMax: 200.0,

    diffMin: 0.0,
    diffMax: 100.0
};

const EXTRA_DIFF_LIMIT_KEYS = [
    'diffDiantAcelMin',
    'diffDiantAcelMax',
    'diffDiantDesacMin',
    'diffDiantDesacMax',
    'diffTrasAcelMin',
    'diffTrasAcelMax',
    'diffTrasDesacMin',
    'diffTrasDesacMax',
    'diffCentralMin',
    'diffCentralMax',
    // Chaves legadas aceitas por compatibilidade
    'difDiantAcelMin',
    'difDiantAcelMax',
    'difDiantDesacelMin',
    'difDiantDesacelMax',
    'difTrasAcelMin',
    'difTrasAcelMax',
    'difTrasDesacelMin',
    'difTrasDesacelMax',
    'difCentralMin',
    'difCentralMax'
];

const LIMIT_KEYS = Object.freeze([
    ...Object.keys(DEFAULT_LIMITS),
    ...EXTRA_DIFF_LIMIT_KEYS
]);

const ALLOWED_LIMIT_KEY_SET = new Set(LIMIT_KEYS);

const MIN_MAX_PAIRS = [
    ['pneuDiantMin', 'pneuDiantMax'],
    ['pneuTrasMin', 'pneuTrasMax'],
    ['camberDiantMin', 'camberDiantMax'],
    ['camberTrasMin', 'camberTrasMax'],
    ['toeDiantMin', 'toeDiantMax'],
    ['toeTrasMin', 'toeTrasMax'],
    ['casterMin', 'casterMax'],
    ['arbDiantMin', 'arbDiantMax'],
    ['arbTrasMin', 'arbTrasMax'],
    ['molaDiantMin', 'molaDiantMax'],
    ['molaTrasMin', 'molaTrasMax'],
    ['alturaDiantMin', 'alturaDiantMax'],
    ['alturaTrasMin', 'alturaTrasMax'],
    ['retornoDiantMin', 'retornoDiantMax'],
    ['retornoTrasMin', 'retornoTrasMax'],
    ['compDiantMin', 'compDiantMax'],
    ['compTrasMin', 'compTrasMax'],
    ['aeroDiantMin', 'aeroDiantMax'],
    ['aeroTrasMin', 'aeroTrasMax'],
    ['freioBalancoMin', 'freioBalancoMax'],
    ['freioPressaoMin', 'freioPressaoMax'],
    ['diffMin', 'diffMax'],
    ['diffDiantAcelMin', 'diffDiantAcelMax'],
    ['diffDiantDesacMin', 'diffDiantDesacMax'],
    ['diffTrasAcelMin', 'diffTrasAcelMax'],
    ['diffTrasDesacMin', 'diffTrasDesacMax'],
    ['diffCentralMin', 'diffCentralMax'],
    ['difDiantAcelMin', 'difDiantAcelMax'],
    ['difDiantDesacelMin', 'difDiantDesacelMax'],
    ['difTrasAcelMin', 'difTrasAcelMax'],
    ['difTrasDesacelMin', 'difTrasDesacelMax'],
    ['difCentralMin', 'difCentralMax']
];

function parseFinite(val) {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'boolean') return null;
    const num = Number(val);
    return Number.isFinite(num) ? num : null;
}

function normalizarLimites(limitesInput = {}) {
    const m = { ...DEFAULT_LIMITS };

    if (limitesInput && typeof limitesInput === 'object' && !Array.isArray(limitesInput)) {
        for (const k of LIMIT_KEYS) {
            if (!Object.prototype.hasOwnProperty.call(limitesInput, k)) continue;
            if (!ALLOWED_LIMIT_KEY_SET.has(k)) continue;
            const num = parseFinite(limitesInput[k]);
            if (num !== null) {
                m[k] = num;
            }
        }

        // Sincroniza limites por eixo e globais para compatibilidade total
        const pneuMin = parseFinite(limitesInput.pneuMin);
        if (pneuMin !== null && !Object.prototype.hasOwnProperty.call(limitesInput, 'pneuDiantMin')) {
            m.pneuDiantMin = pneuMin;
            m.pneuTrasMin = pneuMin;
        }
        const pneuMax = parseFinite(limitesInput.pneuMax);
        if (pneuMax !== null && !Object.prototype.hasOwnProperty.call(limitesInput, 'pneuDiantMax')) {
            m.pneuDiantMax = pneuMax;
            m.pneuTrasMax = pneuMax;
        }
        const molaMin = parseFinite(limitesInput.molaMin);
        if (molaMin !== null && !Object.prototype.hasOwnProperty.call(limitesInput, 'molaDiantMin')) {
            m.molaDiantMin = molaMin;
            m.molaTrasMin = molaMin;
        }
        const molaMax = parseFinite(limitesInput.molaMax);
        if (molaMax !== null && !Object.prototype.hasOwnProperty.call(limitesInput, 'molaDiantMax')) {
            m.molaDiantMax = molaMax;
            m.molaTrasMax = molaMax;
        }
    }

    // Garante que nenhum valor mínimo ultrapasse o máximo correspondente
    for (const [kMin, kMax] of MIN_MAX_PAIRS) {
        if (typeof m[kMin] === 'number' && typeof m[kMax] === 'number' && m[kMin] > m[kMax]) {
            const temp = m[kMin];
            m[kMin] = m[kMax];
            m[kMax] = temp;
        }
    }

    // Mantém chaves gerais sincronizadas com o range amplo
    m.pneuMin = Math.min(m.pneuDiantMin, m.pneuTrasMin);
    m.pneuMax = Math.max(m.pneuDiantMax, m.pneuTrasMax);
    m.molaMin = Math.min(m.molaDiantMin, m.molaTrasMin);
    m.molaMax = Math.max(m.molaDiantMax, m.molaTrasMax);
    m.alturaMin = Math.min(m.alturaDiantMin, m.alturaTrasMin);
    m.alturaMax = Math.max(m.alturaDiantMax, m.alturaTrasMax);
    m.aeroMin = Math.min(m.aeroDiantMin, m.aeroTrasMin);
    m.aeroMax = Math.max(m.aeroDiantMax, m.aeroTrasMax);
    m.arbMin = Math.min(m.arbDiantMin, m.arbTrasMin);
    m.arbMax = Math.max(m.arbDiantMax, m.arbTrasMax);
    m.retornoMin = Math.min(m.retornoDiantMin, m.retornoTrasMin);
    m.retornoMax = Math.max(m.retornoDiantMax, m.retornoTrasMax);
    m.compMin = Math.min(m.compDiantMin, m.compTrasMin);
    m.compMax = Math.max(m.compDiantMax, m.compTrasMax);

    return m;
}

module.exports = {
    DEFAULT_LIMITS,
    LIMIT_KEYS,
    normalizarLimites
};
