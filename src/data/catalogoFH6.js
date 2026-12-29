/**
 * Catálogo Forza Horizon 6 (Horizon Tunning).
 *
 * Fonte: lista oficial de engine swaps — https://forza.net/fh6engines
 * (atualizada em 17/12/2026, Série 8). Os campos PI, tipo de carro, motor,
 * cilindrada, layout, cilindros, aspiração, potência (HP) e torque (lb-ft)
 * foram copiados dessa tabela.
 *
 * Códigos de aspiração usados pela página:
 *   NA   = aspirado
 *   ST   = turbo simples
 *   TT   = biturbo
 *   CSC  = supercharger centrífugo
 *   PDSC = supercharger de deslocamento positivo
 *   DSC  = aparece na lista sem descrição na página (mantido como veio)
 *
 * As outras bases citadas (forza6-db.milleni.me, forza.labsgg.com,
 * forza.nerdyderg.com) são aplicações que montam os dados em JavaScript no
 * navegador e não expõem tabela legível por requisição HTTP, então não foram
 * importadas. Para ampliar o catálogo, acrescente linhas em MOTORES e CARROS
 * no mesmo formato.
 */

const HP_PARA_KW = 0.7457;
const LBFT_PARA_NM = 1.3558;

const ASPIRACAO = {
    NA: { nome: 'Aspirado', entregaTorque: 0.92 },
    ST: { nome: 'Turbo simples', entregaTorque: 1.00 },
    TT: { nome: 'Biturbo', entregaTorque: 1.04 },
    CSC: { nome: 'Supercharger centrífugo', entregaTorque: 0.96 },
    PDSC: { nome: 'Supercharger deslocamento positivo', entregaTorque: 1.06 },
    DSC: { nome: 'DSC (não detalhado na lista oficial)', entregaTorque: 1.00 }
};

// Faixas de classe PI do Forza (D a X).
const CLASSES_PI = [
    { classe: 'D', min: 100, max: 199 },
    { classe: 'C', min: 200, max: 299 },
    { classe: 'B', min: 300, max: 399 },
    { classe: 'A', min: 400, max: 499 },
    { classe: 'S1', min: 500, max: 599 },
    { classe: 'S2', min: 600, max: 699 },
    { classe: 'R', min: 700, max: 799 },
    { classe: 'X', min: 800, max: 999 }
];

const MOTORES = [
    { id: 'i4-18-twin-charged', nome: '1.8L I4 - Twin Charged', dispL: 1.8, layout: 'Inline', cil: 4, asp: 'ST', hp: 247, torqueLbFt: 214 },
    { id: 'i6-32', nome: '3.2L I6', dispL: 3.2, layout: 'Inline', cil: 6, asp: 'NA', hp: 321, torqueLbFt: 258 },
    { id: 'f4-20-turbo-rally', nome: '2.0L F4 - Turbo Rally', dispL: 2.0, layout: 'Flat', cil: 4, asp: 'ST', hp: 330, torqueLbFt: 480 },
    { id: 'i3-12-motorbike', nome: '1.2L I3 - Motorbike Engine', dispL: 1.2, layout: 'Inline', cil: 3, asp: 'NA', hp: 180, torqueLbFt: 94 },
    { id: 'i4-16-vvt', nome: '1.6L I4 - VVT', dispL: 1.6, layout: 'Inline', cil: 4, asp: 'NA', hp: 182, torqueLbFt: 118 },
    { id: 'i4-20-vvt', nome: '2.0L I4 - VVT', dispL: 2.0, layout: 'Inline', cil: 4, asp: 'NA', hp: 212, torqueLbFt: 149 },
    { id: 'v4-11-motorbike', nome: '1.1L V4 - Motorbike Engine', dispL: 1.1, layout: 'V', cil: 4, asp: 'NA', hp: 214, torqueLbFt: 92 },
    { id: 'i4-10-motorbike', nome: '1.0L I4 - Motorbike Engine', dispL: 1.0, layout: 'Inline', cil: 4, asp: 'NA', hp: 215, torqueLbFt: 83 },
    { id: 'i3-16-t', nome: '1.6L I3-T', dispL: 1.6, layout: 'Inline', cil: 3, asp: 'ST', hp: 257, torqueLbFt: 265 },
    { id: 'i4-16-turbo-rally', nome: '1.6L I4 - Turbo Rally', dispL: 1.6, layout: 'Inline', cil: 4, asp: 'ST', hp: 300, torqueLbFt: 332 },
    { id: 'racing-30-i6t', nome: 'Racing 3.0L I6T', dispL: 3.0, layout: 'Inline', cil: 6, asp: 'ST', hp: 805, torqueLbFt: 571 },
    { id: 'i4-14-turbo', nome: '1.4L I4 - Turbo', dispL: 1.4, layout: 'Inline', cil: 4, asp: 'ST', hp: 158, torqueLbFt: 169 },
    { id: 'i4-14-motorbike', nome: '1.4L I4 - Motorbike Engine', dispL: 1.3, layout: 'Inline', cil: 4, asp: 'NA', hp: 196, torqueLbFt: 113 },
    { id: 'v6-35-tt-hybrid', nome: '3.5L TT Hybrid', dispL: 3.5, layout: 'V', cil: 6, asp: 'TT', hp: 573, torqueLbFt: 624 },
    { id: 'v10-52-a', nome: '5.2L V10', dispL: 5.2, layout: 'V', cil: 10, asp: 'NA', hp: 602, torqueLbFt: 413 },
    { id: 'v10-52-b', nome: '5.2L V10', dispL: 5.2, layout: 'V', cil: 10, asp: 'NA', hp: 542, torqueLbFt: 398 },
    { id: 'v10-52-c', nome: '5.2L V10', dispL: 5.2, layout: 'V', cil: 10, asp: 'NA', hp: 643, torqueLbFt: 375 },
    { id: 'v10-52-d', nome: '5.2L V10', dispL: 5.2, layout: 'V', cil: 10, asp: 'NA', hp: 611, torqueLbFt: 416 },
    { id: 'v12-65-a', nome: '6.5L V12', dispL: 6.5, layout: 'V', cil: 12, asp: 'NA', hp: 700, torqueLbFt: 509 },
    { id: 'v12-65-b', nome: '6.5L V12', dispL: 6.5, layout: 'V', cil: 12, asp: 'NA', hp: 1140, torqueLbFt: 664 },
    { id: 'v12-65-c', nome: '6.5L V12', dispL: 6.5, layout: 'V', cil: 12, asp: 'NA', hp: 1000, torqueLbFt: 545 },
    { id: 'racing-v12', nome: 'Racing V12', dispL: 4.7, layout: 'V', cil: 12, asp: 'NA', hp: 750, torqueLbFt: 383 },
    { id: 'racing-72-v8', nome: 'Racing 7.2L V8', dispL: 7.2, layout: 'V', cil: 8, asp: 'NA', hp: 850, torqueLbFt: 640 },
    { id: 'v8-47', nome: '4.7L V8', dispL: 4.7, layout: 'V', cil: 8, asp: 'NA', hp: 450, torqueLbFt: 354 },
    { id: 'v8-45', nome: '4.5L V8', dispL: 4.5, layout: 'V', cil: 8, asp: 'NA', hp: 562, torqueLbFt: 398 },
    { id: 'v6-35-tt', nome: '3.5L V6-TT', dispL: 3.5, layout: 'V', cil: 6, asp: 'TT', hp: 680, torqueLbFt: 526 },
    { id: 'v6-29-tt', nome: '2.9L V6-TT', dispL: 2.9, layout: 'V', cil: 6, asp: 'TT', hp: 540, torqueLbFt: 442 },
    { id: 'v6-29-tt-b', nome: '2.9L V6-TT', dispL: 2.9, layout: 'V', cil: 6, asp: 'TT', hp: 444, torqueLbFt: 442 },
    { id: 'v6-29-tt-c', nome: '2.9L V6TT', dispL: 2.9, layout: 'V', cil: 6, asp: 'TT', hp: 506, torqueLbFt: 442 },
    { id: 'i4-20-t', nome: '2.0L I4-T', dispL: 2.0, layout: 'Inline', cil: 4, asp: 'ST', hp: 315, torqueLbFt: 310 },
    { id: 'v12-77', nome: '7.7L V12', dispL: 7.7, layout: 'V', cil: 12, asp: 'NA', hp: 800, torqueLbFt: 649 },
    { id: 'v8-89-dsc', nome: '8.9L V8 DSC', dispL: 8.9, layout: 'V', cil: 8, asp: 'DSC', hp: 1500, torqueLbFt: 1100 },
    { id: 'v8-74-tt', nome: '7.4L V8TT', dispL: 7.4, layout: 'V', cil: 8, asp: 'TT', hp: 1750, torqueLbFt: 1475 },
    { id: 'v12-63', nome: '6.3L V12', dispL: 6.3, layout: 'V', cil: 12, asp: 'NA', hp: 780, torqueLbFt: 560 },
    { id: 'v8-55', nome: '5.5L V8', dispL: 5.5, layout: 'V', cil: 8, asp: 'NA', hp: 670, torqueLbFt: 460 },
    { id: 'v8-30-racing', nome: '3.0L V8 - Racing', dispL: 3.0, layout: 'V', cil: 8, asp: 'NA', hp: 475, torqueLbFt: 268 },
    { id: 'v12-70', nome: '7.0L V12', dispL: 6.9, layout: 'V', cil: 12, asp: 'NA', hp: 820, torqueLbFt: 590 },
    { id: 'v6-30-tt', nome: '3.0L V6-TT', dispL: 3.0, layout: 'V', cil: 6, asp: 'TT', hp: 1042, torqueLbFt: 995 },
    { id: 'v12-52-tt', nome: '5.2L V12 - TT', dispL: 5.2, layout: 'V', cil: 12, asp: 'TT', hp: 608, torqueLbFt: 516 },
    { id: 'v12-60', nome: '6.0L V12', dispL: 6.0, layout: 'V', cil: 12, asp: 'NA', hp: 650, torqueLbFt: 485 },
    { id: 'v8-40-tt', nome: '4.0L V8-TT', dispL: 4.0, layout: 'V', cil: 8, asp: 'TT', hp: 591, torqueLbFt: 590 },
    { id: 'i5-25-t', nome: '2.5L I5-T', dispL: 2.5, layout: 'Inline', cil: 5, asp: 'ST', hp: 394, torqueLbFt: 354 },
    { id: 'v8-42', nome: '4.2L V8', dispL: 4.2, layout: 'V', cil: 8, asp: 'NA', hp: 442, torqueLbFt: 317 },
    { id: 'v8-62', nome: '6.2L V8', dispL: 6.2, layout: 'V', cil: 8, asp: 'NA', hp: 510, torqueLbFt: 457 },
    { id: 'i4-18-dsc', nome: '1.8L I4-DSC', dispL: 1.8, layout: 'Inline', cil: 4, asp: 'DSC', hp: 158, torqueLbFt: 166 },
    { id: 'v8-50', nome: '5.0L V8', dispL: 5.0, layout: 'V', cil: 8, asp: 'NA', hp: 486, torqueLbFt: 418 },
    { id: 'racing-v6', nome: 'Racing V6', dispL: 3.4, layout: 'V', cil: 6, asp: 'NA', hp: 360, torqueLbFt: 265 }
];

const CARROS = [
    { nome: '2017 Abarth 124 Spider', pi: 450, tipo: 'Modern Sports Cars', motorEstoque: null, swaps: ['i4-18-twin-charged', 'i6-32', 'f4-20-turbo-rally'] },
    { nome: '2016 Abarth 695 Biposto', pi: 540, tipo: 'Hot Hatch', motorEstoque: null, swaps: ['i3-12-motorbike', 'i4-16-vvt', 'i4-20-vvt', 'v4-11-motorbike', 'i4-10-motorbike', 'i3-16-t', 'i4-16-turbo-rally'] },
    { nome: '1980 Abarth Fiat 131', pi: 399, tipo: 'Classic Rally', motorEstoque: null, swaps: ['i3-16-t', 'i4-16-turbo-rally', 'i6-32', 'racing-30-i6t'] },
    { nome: '1968 Abarth 595 esseesse', pi: 100, tipo: 'Cult Cars', motorEstoque: null, swaps: ['i4-14-turbo', 'i3-12-motorbike', 'i4-14-motorbike', 'v4-11-motorbike', 'i4-10-motorbike', 'i3-16-t', 'i4-16-turbo-rally'] },
    { nome: '2023 Acura Integra A-Spec', pi: 484, tipo: 'Hot Hatch', motorEstoque: null, swaps: ['i4-16-vvt', 'i4-20-vvt', 'i4-16-turbo-rally', 'i4-20-t', 'racing-30-i6t'] },
    { nome: '2022 Acura NSX Type S', pi: 734, tipo: 'Modern Supercars', motorEstoque: null, swaps: ['v6-35-tt-hybrid', 'v10-52-a', 'v12-65-a', 'racing-v12', 'racing-72-v8'] },
    { nome: '2002 Acura RSX Type S', pi: 462, tipo: 'Retro Hot Hatch', motorEstoque: null, swaps: ['i4-20-vvt', 'i3-16-t', 'i4-16-turbo-rally', 'i4-20-t', 'i6-32'] },
    { nome: '2001 Acura Integra Type R', pi: 471, tipo: 'Retro Hot Hatch', motorEstoque: null, swaps: ['i4-20-vvt', 'i3-16-t', 'i4-16-turbo-rally', 'i4-20-t', 'i6-32'] },
    { nome: '2021 Alfa Romeo Giulia GTAm', pi: 711, tipo: 'Modern Super Saloons', motorEstoque: null, swaps: ['v8-47', 'v8-45', 'v6-35-tt'] },
    { nome: '2017 Alfa Romeo Giulia Quadrifoglio', pi: 667, tipo: 'Modern Super Saloons', motorEstoque: 'v6-29-tt', swaps: ['v8-47', 'v8-45', 'v6-35-tt'] },
    { nome: '2014 Alfa Romeo 4C', pi: 644, tipo: 'Modern Sports Cars', motorEstoque: null, swaps: ['i3-16-t', 'i6-32', 'v8-47'] },
    { nome: '2011 Alfa Romeo Giulietta Quadrifoglio Verde', pi: 498, tipo: 'Hot Hatch', motorEstoque: null, swaps: ['i3-16-t', 'i4-16-turbo-rally', 'i4-20-t', 'v8-47', 'v6-29-tt'] },
    { nome: '2007 Alfa Romeo 8C Competizione', pi: 635, tipo: 'GT Cars', motorEstoque: 'v8-47', swaps: ['v8-62', 'v8-45'] },
    { nome: '1992 Alfa Romeo 155 Q4', pi: 439, tipo: 'Retro Super Saloons', motorEstoque: null, swaps: ['i4-16-turbo-rally', 'racing-v6', 'v8-47', 'v6-29-tt-c'] },
    { nome: '1990 Alfa Romeo SE 048SP', pi: 978, tipo: 'Retro Racers', motorEstoque: null, swaps: ['v8-47', 'v6-29-tt'] },
    { nome: '1968 Alfa Romeo 33 Stradale', pi: 593, tipo: 'Classic Racers', motorEstoque: null, swaps: ['v8-47', 'v8-45'] },
    { nome: '1968 Alfa Romeo Autodelta Tipo 33/2 Daytona', pi: 696, tipo: 'Classic Racers', motorEstoque: null, swaps: ['v8-47', 'v8-45', 'v6-35-tt'] },
    { nome: '1965 Alfa Romeo Giulia Sprint GTA Stradale', pi: 379, tipo: 'Rare Classics', motorEstoque: null, swaps: ['i4-20-vvt', 'i6-32', 'v8-47'] },
    { nome: '1965 Alfa Romeo Giulia TZ2', pi: 532, tipo: 'Classic Racers', motorEstoque: null, swaps: ['i6-32', 'v8-47'] },
    { nome: '2022 Alumicraft #6165 Trick Truck', pi: 485, tipo: 'Unlimited Offroad', motorEstoque: null, swaps: ['v12-77', 'racing-72-v8'] },
    { nome: '2021 Alumicraft #122 Class 1 Buggy', pi: 571, tipo: 'Unlimited Buggies', motorEstoque: null, swaps: ['v12-77', 'racing-72-v8'] },
    { nome: '2015 Alumicraft Class 10 Race Car', pi: 532, tipo: 'Unlimited Buggies', motorEstoque: null, swaps: ['i4-16-turbo-rally'] },
    { nome: '2554 AMG Transport Dynamics M12S Warthog CST', pi: 663, tipo: 'Unlimited Offroad', motorEstoque: null, swaps: ['v12-77', 'racing-72-v8', 'v8-89-dsc', 'v8-74-tt'] },
    { nome: '2019 Apollo Intensa Emozione', pi: 916, tipo: 'Extreme Track Toys', motorEstoque: 'v12-63', swaps: ['v8-55', 'racing-v12', 'racing-72-v8'] },
    { nome: '2016 Ariel Nomad', pi: 601, tipo: 'Unlimited Buggies', motorEstoque: null, swaps: ['i4-16-turbo-rally', 'v8-30-racing'] },
    { nome: '2013 Ariel Atom 500 V8', pi: 825, tipo: 'Extreme Track Toys', motorEstoque: 'v8-30-racing', swaps: ['racing-v12'] },
    { nome: '2023 Aston Martin Valkyrie', pi: 924, tipo: 'Hypercars', motorEstoque: 'v12-65-b', swaps: ['v12-70', 'v6-30-tt'] },
    { nome: '2022 Aston Martin Valkyrie AMR Pro', pi: 989, tipo: 'Extreme Track Toys', motorEstoque: 'v12-65-c', swaps: ['v12-70'] },
    { nome: '2021 Aston Martin DBX', pi: 618, tipo: 'Sports Utility Heroes', motorEstoque: null, swaps: ['v12-52-tt', 'racing-v12', 'v12-70', 'v6-30-tt', 'v12-65-b'] },
    { nome: '2019 Aston Martin Vantage', pi: 696, tipo: 'GT Cars', motorEstoque: null, swaps: ['v10-52-a', 'v12-52-tt', 'v12-70', 'v6-30-tt', 'v12-65-b'] },
    { nome: '2019 Aston Martin DBS Superleggera', pi: 736, tipo: 'Super GT', motorEstoque: null, swaps: ['v12-70', 'v6-30-tt', 'v12-65-b'] },
    { nome: '2019 Aston Martin Valhalla Concept Car', pi: 960, tipo: 'Hypercars', motorEstoque: 'v6-30-tt', swaps: ['v12-70', 'v12-65-b'] },
    { nome: '2017 Aston Martin DB11', pi: 679, tipo: 'Super GT', motorEstoque: 'v12-52-tt', swaps: ['v12-70', 'v6-30-tt', 'v12-65-b'] },
    { nome: '2017 Aston Martin Vulcan AMR Pro', pi: 898, tipo: 'Extreme Track Toys', motorEstoque: null, swaps: ['v12-60', 'racing-v12'] },
    { nome: '2016 Aston Martin Vulcan', pi: 884, tipo: 'Extreme Track Toys', motorEstoque: 'v12-70', swaps: ['racing-v12', 'racing-72-v8', 'v6-30-tt', 'v12-65-b'] },
    { nome: '2003 Aston Martin DB7 GT', pi: 566, tipo: 'Retro Sports Cars', motorEstoque: null, swaps: ['v8-50', 'v8-62', 'v12-70', 'v6-30-tt', 'v12-65-b'] },
    { nome: '1964 Aston Martin DB5', pi: 417, tipo: 'Rare Classics', motorEstoque: null, swaps: ['v12-70', 'v6-30-tt', 'v12-65-b'] },
    { nome: '2023 Audi R8 Coupé V10 GT RWD', pi: 769, tipo: 'Modern Supercars', motorEstoque: 'v10-52-d', swaps: ['v8-42', 'v10-52-b', 'v10-52-c', 'racing-v12'] },
    { nome: '2021 Audi RS 7 Sportback', pi: 655, tipo: 'Modern Super Saloons', motorEstoque: 'v8-40-tt', swaps: ['v8-42', 'v6-29-tt-b', 'v12-65-a'] },
    { nome: '2021 Audi RS 6 Avant', pi: 650, tipo: 'Modern Super Saloons', motorEstoque: 'v8-40-tt', swaps: ['v8-62', 'v10-52-a', 'racing-30-i6t'] },
    { nome: '2020 Audi RS 3 Sedan', pi: 617, tipo: 'Modern Super Saloons', motorEstoque: 'i5-25-t', swaps: ['i4-18-dsc', 'v8-42', 'v6-29-tt-b', 'v8-40-tt'] },
    { nome: '2020 Audi R8 V10 performance', pi: 738, tipo: 'Modern Supercars', motorEstoque: null, swaps: ['v8-42', 'v10-52-b', 'v10-52-c', 'racing-v12'] },
    { nome: '2018 Audi RS 4 Avant', pi: 637, tipo: 'Modern Super Saloons', motorEstoque: 'v6-29-tt-b', swaps: ['v8-62', 'v10-52-a', 'racing-30-i6t'] },
    { nome: '2016 Audi R8 V10 plus', pi: 731, tipo: 'Modern Supercars', motorEstoque: null, swaps: ['v10-52-b', 'v10-52-d', 'v10-52-c', 'racing-v12'] },
    { nome: '2015 Audi RS 6 Avant', pi: 640, tipo: 'Modern Super Saloons', motorEstoque: null, swaps: ['v8-42'] }
];

const MOTORES_POR_ID = new Map(MOTORES.map((m) => [m.id, m]));

function normalizarTexto(txt) {
    return String(txt || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function hpParaKw(hp) { return Number(hp) * HP_PARA_KW; }
function lbftParaNm(t) { return Number(t) * LBFT_PARA_NM; }

function buscarMotor(id) {
    return MOTORES_POR_ID.get(id) || null;
}

/** Encontra o carro do catálogo pelo nome (aceita nome parcial, ex.: "Audi RS 3 Sedan"). */
function buscarCarro(nome) {
    const alvo = normalizarTexto(nome);
    if (!alvo) return null;
    let melhor = null;
    let melhorScore = 0;
    for (const carro of CARROS) {
        const n = normalizarTexto(carro.nome);
        if (n === alvo) return carro;
        if (n.includes(alvo) || alvo.includes(n)) {
            const score = Math.min(n.length, alvo.length);
            if (score > melhorScore) { melhor = carro; melhorScore = score; }
        }
    }
    return melhor;
}

function classificarPI(pi) {
    const valor = Number(pi);
    if (!valor) return null;
    const faixa = CLASSES_PI.find((c) => valor >= c.min && valor <= c.max);
    return faixa ? faixa.classe : null;
}

/**
 * Melhor swap de motor para o carro, priorizando potência e, opcionalmente,
 * um tipo de aspiração (ex.: 'TT' para biturbo).
 */
function sugerirSwap(carro, opcoes = {}) {
    if (!carro || !Array.isArray(carro.swaps) || !carro.swaps.length) return null;
    const pref = opcoes.preferenciaAspiracao || null;
    const candidatos = carro.swaps
        .map((id) => buscarMotor(id))
        .filter(Boolean)
        .map((motor) => ({
            motor,
            hp: motor.hp,
            kw: Math.round(hpParaKw(motor.hp) * 10) / 10,
            torqueNm: Math.round(lbftParaNm(motor.torqueLbFt)),
            score: motor.hp * (pref && motor.asp === pref ? 1.15 : 1)
        }))
        .sort((a, b) => b.score - a.score);
    return candidatos[0] || null;
}

function entregaTorquePorAspiracao(asp) {
    return (ASPIRACAO[asp] && ASPIRACAO[asp].entregaTorque) || 1.0;
}

module.exports = {
    MOTORES,
    CARROS,
    ASPIRACAO,
    CLASSES_PI,
    buscarMotor,
    buscarCarro,
    classificarPI,
    sugerirSwap,
    entregaTorquePorAspiracao,
    hpParaKw,
    lbftParaNm
};
