'use strict';

/**
 * Avaliação física em tempo real de um setup de tunagem (Horizon Tunning).
 *
 * Módulo 100% puro (zero dependências HTTP ou banco de dados).
 * Compara o setup editado pelo usuário contra a referência determinística
 * do motor físico e invariantes de dinâmica veicular, produzindo:
 *  - score (geral 0..100 e 8 subsistemas 0..100)
 *  - alertas diagnósticos ('ok' | 'warn' | 'critical')
 *  - séries numéricas prontas para gráficos (balanceSeries, rollPenaltyCurve, subsystemScores)
 *  - diagnóstico derivado do setup avaliado
 */

const { calcularSetupFisico } = require('../motorTunagem');
const { lerEntradas } = require('./entradas');
const { consultarCatalogo } = require('./catalogo');
const { MR, G } = require('./constantes');
const { clamp, roundTo } = require('./util');
const { normalizarLimites } = require('../../shared/limites');

const CHAVES_COMPUTAVEIS = [
    'pneuDianteiro', 'pneuTraseiro',
    'camberDianteiro', 'camberTraseiro', 'toeDianteiro', 'toeTraseiro', 'casterDianteiro',
    'arbDianteira', 'arbTraseira',
    'molaDianteira', 'molaTraseira',
    'alturaDianteira', 'alturaTraseira',
    'retornoDianteiro', 'retornoTraseiro', 'compDianteira', 'compTraseira',
    'aeroDianteira', 'aeroTraseira',
    'freioBalanco', 'freioPressao',
    'diffDiantAcel', 'diffDiantDesac', 'diffTrasAcel', 'diffTrasDesac', 'diffCentro'
];

const PESOS_SUBSISTEMAS = {
    molas: 0.16,
    arb: 0.15,
    amortecimento: 0.14,
    alinhamento: 0.13,
    pneus: 0.12,
    aerodinamica: 0.10,
    freios: 0.10,
    diferencial: 0.10
};

const ROTULOS_SUBSISTEMAS = {
    pneus: 'Pneus',
    alinhamento: 'Alinhamento',
    arb: 'Barras (ARB)',
    molas: 'Molas',
    amortecimento: 'Amortecimento',
    aerodinamica: 'Aerodinâmica',
    freios: 'Freios',
    diferencial: 'Diferencial'
};

function scoreFromPenalty(penalty) {
    return Math.round(clamp(100 - Math.max(0, penalty), 0, 100));
}

function makeBalanceEntry(subsistema, fracFrontAtual, fracFrontIdeal) {
    const dianteiro = roundTo(clamp(fracFrontAtual * 100, 0, 100), 1);
    const traseiro = roundTo(100 - dianteiro, 1);
    const idealDianteiro = roundTo(clamp(fracFrontIdeal * 100, 0, 100), 1);
    return { subsistema, dianteiro, traseiro, idealDianteiro };
}

/**
 * Modelo de sensibilidade de carga do pneu (Milliken & Milliken / Gillespie):
 * deslocar a fração de rigidez de rolagem (delta = fracRollAtual - fracRollIdeal)
 * satura o eixo sobrecarregado de forma não-linear e reduz a aderência lateral total.
 */
function calcularGripRolagem(delta) {
    const absD = Math.abs(delta);
    const fator = 1 - 2.2 * delta * delta - 0.6 * absD * absD * absD;
    return roundTo(clamp(fator, 0.65, 1.0), 4);
}

function rotuloDeltaRolagem(delta) {
    const pct = Math.round(delta * 100);
    if (pct === 0) return '0% (Ótimo)';
    if (pct < 0) return `${pct}% (Sobresterço)`;
    return `+${pct}% (Substerço)`;
}

function mesclarSetup(refSetup, setupAtual) {
    const src = setupAtual && typeof setupAtual === 'object' ? setupAtual : {};
    const merged = {};
    for (const chave of CHAVES_COMPUTAVEIS) {
        const val = src[chave];
        if (val !== undefined && val !== null && val !== '' && Number.isFinite(Number(val))) {
            merged[chave] = Number(val);
        } else {
            merged[chave] = refSetup[chave];
        }
    }
    return merged;
}

function avaliarSetup(fichaCarro = {}, setupAtual = {}, limitesRaw = {}) {
    const lim = normalizarLimites(limitesRaw);
    const e = lerEntradas(fichaCarro, lim);
    Object.assign(e, consultarCatalogo(e.s, e.potencia, e.fatorCilindrada, e.estilo));

    const ref = calcularSetupFisico(fichaCarro, lim, '');
    const r = ref.setup;
    const s = mesclarSetup(r, setupAtual);

    const alertas = [];
    const addAlert = (nivel, subsistema, titulo, detalhe) => {
        alertas.push({ nivel, subsistema, titulo, detalhe });
    };

    // 1. Pneus
    const dPneuD = Math.abs(s.pneuDianteiro - r.pneuDianteiro);
    const dPneuT = Math.abs(s.pneuTraseiro - r.pneuTraseiro);
    const deltaPneuAtual = s.pneuTraseiro - s.pneuDianteiro;
    const deltaPneuRef = r.pneuTraseiro - r.pneuDianteiro;
    const dDeltaPneu = Math.abs(deltaPneuAtual - deltaPneuRef);
    const pneuForaLimite = (
        s.pneuDianteiro < lim.pneuDiantMin || s.pneuDianteiro > lim.pneuDiantMax ||
        s.pneuTraseiro < lim.pneuTrasMin || s.pneuTraseiro > lim.pneuTrasMax
    );

    let penPneus = (dPneuD + dPneuT) * 42 + dDeltaPneu * 25;
    if (pneuForaLimite) penPneus += 30;
    const scorePneus = scoreFromPenalty(penPneus);

    if (pneuForaLimite || Math.max(dPneuD, dPneuT) > 0.60) {
        addAlert(
            'critical',
            'pneus',
            'Pressão dos pneus fora da janela segura',
            `Atual ${s.pneuDianteiro.toFixed(2)}/${s.pneuTraseiro.toFixed(2)} bar vs. referência ${r.pneuDianteiro.toFixed(2)}/${r.pneuTraseiro.toFixed(2)} bar para composto ${e.composto}.`
        );
    } else if (Math.max(dPneuD, dPneuT) > 0.30) {
        addAlert(
            'warn',
            'pneus',
            'Pressão dos pneus distante do ideal do composto',
            `Desvio de até ${Math.max(dPneuD, dPneuT).toFixed(2)} bar em relação à referência (${r.pneuDianteiro.toFixed(2)}/${r.pneuTraseiro.toFixed(2)} bar).`
        );
    }

    // 2. Alinhamento
    const dCamD = Math.abs(s.camberDianteiro - r.camberDianteiro);
    const dCamT = Math.abs(s.camberTraseiro - r.camberTraseiro);
    const dToeD = Math.abs(s.toeDianteiro - r.toeDianteiro);
    const dToeT = Math.abs(s.toeTraseiro - r.toeTraseiro);
    const dCaster = Math.abs(s.casterDianteiro - r.casterDianteiro);

    let penAlinhamento = dCamD * 14 + dCamT * 14 + (dToeD + dToeT) * 35 + dCaster * 8;
    const camberPositivoPista = (s.camberDianteiro > 0.1 || s.camberTraseiro > 0.1) && e.estilo !== 'Arrancada';
    if (camberPositivoPista) penAlinhamento += 28;
    if (Math.abs(s.toeDianteiro) > 1.0 || Math.abs(s.toeTraseiro) > 1.0) penAlinhamento += 20;
    const scoreAlinhamento = scoreFromPenalty(penAlinhamento);

    if (camberPositivoPista) {
        addAlert(
            'critical',
            'alinhamento',
            'Cambagem positiva reduz aderência lateral em curva',
            `Cambagem atual ${s.camberDianteiro.toFixed(1)}°/${s.camberTraseiro.toFixed(1)}°. Em ${e.estilo}, recomenda-se cambagem negativa (${r.camberDianteiro.toFixed(1)}°/${r.camberTraseiro.toFixed(1)}°).`
        );
    } else if (s.camberDianteiro < -4.8 || s.camberTraseiro < -4.0) {
        addAlert(
            'warn',
            'alinhamento',
            'Cambagem negativa muito agressiva',
            `Valores extremos (${s.camberDianteiro.toFixed(1)}°/${s.camberTraseiro.toFixed(1)}°) reduzem a área de contato em frenagem e aceleração em reta.`
        );
    }

    if (Math.abs(s.toeDianteiro) > 0.5 || Math.abs(s.toeTraseiro) > 0.5) {
        addAlert(
            'warn',
            'alinhamento',
            'Convergência (toe) elevada',
            `Toe atual ${s.toeDianteiro.toFixed(2)}°/${s.toeTraseiro.toFixed(2)}° aumenta arrasto por rolamento e desgaste térmico dos pneus.`
        );
    }

    // 3. Barras estabilizadoras (ARB)
    const spanArbD = Math.max(1e-6, lim.arbDiantMax - lim.arbDiantMin);
    const spanArbT = Math.max(1e-6, lim.arbTrasMax - lim.arbTrasMin);
    const normArbD = clamp((s.arbDianteira - lim.arbDiantMin) / spanArbD, 0, 1);
    const normArbT = clamp((s.arbTraseira - lim.arbTrasMin) / spanArbT, 0, 1);
    const fracArbAtual = (normArbD + normArbT) > 1e-6 ? normArbD / (normArbD + normArbT) : 0.5;

    let pctArbIdeal;
    if (e.transmissao === 'FWD') pctArbIdeal = 0.30;
    else if (e.transmissao === 'AWD') pctArbIdeal = clamp(e.fracDiant - 0.10, 0.25, 0.70);
    else pctArbIdeal = clamp(e.fracDiant - 0.05, 0.25, 0.70);

    const deltaArb = fracArbAtual - pctArbIdeal;
    const dArbD = Math.abs(s.arbDianteira - r.arbDianteira) / spanArbD;
    const dArbT = Math.abs(s.arbTraseira - r.arbTraseira) / spanArbT;
    const scoreArb = scoreFromPenalty(Math.abs(deltaArb) * 160 + (dArbD + dArbT) * 28);

    if (Math.abs(deltaArb) > 0.22) {
        const tendencia = deltaArb > 0 ? 'substerço acentuado' : 'sobresterço acentuado';
        addAlert(
            'critical',
            'arb',
            'Desequilíbrio severo nas barras estabilizadoras (ARB)',
            `Fração dianteira de ARB em ${(fracArbAtual * 100).toFixed(1)}% vs. ideal ${(pctArbIdeal * 100).toFixed(1)}% para ${e.transmissao}, gerando ${tendencia}.`
        );
    } else if (Math.abs(deltaArb) > 0.12) {
        const tendencia = deltaArb > 0 ? 'substerço' : 'sobresterço';
        addAlert(
            'warn',
            'arb',
            'Distribuição de ARB deslocada do equilíbrio',
            `Fração dianteira de ARB em ${(fracArbAtual * 100).toFixed(1)}% (ideal ${(pctArbIdeal * 100).toFixed(1)}%), favorecendo ${tendencia}.`
        );
    }

    // 4. Aerodinâmica (calculada antes das molas para verificar bottoming sob downforce)
    const spanAeroD = Math.max(1e-6, lim.aeroDiantMax - lim.aeroDiantMin);
    const spanAeroT = Math.max(1e-6, lim.aeroTrasMax - lim.aeroTrasMin);
    const somaAeroAtual = s.aeroDianteira + s.aeroTraseira;
    const somaAeroRef = r.aeroDianteira + r.aeroTraseira;
    const aeroFracAtual = somaAeroAtual > 1e-6 ? s.aeroDianteira / somaAeroAtual : e.fracDiant;
    const aeroFracRef = somaAeroRef > 1e-6 ? r.aeroDianteira / somaAeroRef : e.fracDiant;
    const dAeroD = Math.abs(s.aeroDianteira - r.aeroDianteira) / spanAeroD;
    const dAeroT = Math.abs(s.aeroTraseira - r.aeroTraseira) / spanAeroT;
    const deltaAero = aeroFracAtual - aeroFracRef;
    const scoreAero = scoreFromPenalty(Math.abs(deltaAero) * 180 + (dAeroD + dAeroT) * 24);

    if (Math.abs(deltaAero) > 0.14) {
        const efeito = deltaAero > 0 ? 'sobresterço em alta velocidade' : 'substerço em alta velocidade';
        addAlert(
            'warn',
            'aerodinamica',
            'Balanço aerodinâmico fora do alvo',
            `Carga dianteira em ${(aeroFracAtual * 100).toFixed(1)}% vs. referência ${(aeroFracRef * 100).toFixed(1)}%, tendendo a ${efeito}.`
        );
    }

    // 5. Molas & Altura
    const kWheelD = Math.max(0.1, s.molaDianteira) * MR.dianteira * MR.dianteira;
    const kWheelT = Math.max(0.1, s.molaTraseira) * MR.traseira * MR.traseira;
    const kWheelRefD = Math.max(0.1, r.molaDianteira) * MR.dianteira * MR.dianteira;
    const kWheelRefT = Math.max(0.1, r.molaTraseira) * MR.traseira * MR.traseira;

    const freqAtualD = Math.sqrt((kWheelD * 1000) / e.mCornerD) / (2 * Math.PI);
    const freqAtualT = Math.sqrt((kWheelT * 1000) / e.mCornerT) / (2 * Math.PI);
    const freqRefD = ref.diagnostico.freqDiantHz;
    const freqRefT = ref.diagnostico.freqTrasHz;

    const travel = e.cfg.travel * (e.usoUrbano ? 1.25 : 1.0);
    const dfTotalN = ref.diagnostico.downforceVmaxN;
    const kMinAeroD = (e.mCornerD * G + (dfTotalN * aeroFracAtual) / 2) / (travel * 1000);
    const kMinAeroT = (e.mCornerT * G + (dfTotalN * (1 - aeroFracAtual)) / 2) / (travel * 1000);
    const bottomingD = kWheelD < kMinAeroD * 0.78;
    const bottomingT = kWheelT < kMinAeroT * 0.78;

    const rakeAtual = s.alturaTraseira - s.alturaDianteira;
    const rakeRef = r.alturaTraseira - r.alturaDianteira;
    let penMolas = Math.abs(freqAtualD - freqRefD) * 28 + Math.abs(freqAtualT - freqRefT) * 28 + Math.abs(rakeAtual - rakeRef) * 6;
    if (bottomingD || bottomingT) penMolas += 24;
    const scoreMolas = scoreFromPenalty(penMolas);

    if (bottomingD || bottomingT) {
        addAlert(
            'critical',
            'molas',
            'Risco de fim de curso (bottoming) sob carga aerodinâmica',
            `Wheel rate atual (${kWheelD.toFixed(1)}/${kWheelT.toFixed(1)} N/mm) abaixo do mínimo recomendado (${(kMinAeroD * 0.78).toFixed(1)}/${(kMinAeroT * 0.78).toFixed(1)} N/mm) para ${e.velMax} km/h.`
        );
    } else if (Math.abs(freqAtualD - freqRefD) > 0.7 || Math.abs(freqAtualT - freqRefT) > 0.7) {
        addAlert(
            'warn',
            'molas',
            'Frequência natural das molas distante do alvo',
            `Atual ${freqAtualD.toFixed(2)}/${freqAtualT.toFixed(2)} Hz vs. alvo ${freqRefD.toFixed(2)}/${freqRefT.toFixed(2)} Hz para ${e.estilo}.`
        );
    }

    // 6. Amortecimento
    const spanRebD = Math.max(1e-6, lim.retornoDiantMax - lim.retornoDiantMin);
    const spanRebT = Math.max(1e-6, lim.retornoTrasMax - lim.retornoTrasMin);
    const spanCompD = Math.max(1e-6, lim.compDiantMax - lim.compDiantMin);
    const spanCompT = Math.max(1e-6, lim.compTrasMax - lim.compTrasMin);

    const dRebD = Math.abs(s.retornoDianteiro - r.retornoDianteiro) / spanRebD;
    const dRebT = Math.abs(s.retornoTraseiro - r.retornoTraseiro) / spanRebT;
    const dCompD = Math.abs(s.compDianteira - r.compDianteira) / spanCompD;
    const dCompT = Math.abs(s.compTraseira - r.compTraseira) / spanCompT;

    const compSobreRebD = s.compDianteira / Math.max(0.1, s.retornoDianteiro);
    const compSobreRebT = s.compTraseira / Math.max(0.1, s.retornoTraseiro);
    const compMaiorQueReb = s.compDianteira > s.retornoDianteiro || s.compTraseira > s.retornoTraseiro;
    const ratioForaJanela = compSobreRebD < 0.35 || compSobreRebT < 0.35 || compSobreRebD > 0.88 || compSobreRebT > 0.88;

    let penAmort = (dRebD + dRebT + dCompD + dCompT) * 28;
    if (compMaiorQueReb) penAmort += 32;
    else if (ratioForaJanela) penAmort += 12;
    const scoreAmortecimento = scoreFromPenalty(penAmort);

    if (compMaiorQueReb) {
        addAlert(
            'critical',
            'amortecimento',
            'Compressão acima do retorno (amortecimento invertido)',
            `Compressão (${s.compDianteira.toFixed(1)}/${s.compTraseira.toFixed(1)}) não deve exceder retorno (${s.retornoDianteiro.toFixed(1)}/${s.retornoTraseiro.toFixed(1)}), sob risco de perda de contato em ondulações.`
        );
    } else if (ratioForaJanela) {
        addAlert(
            'warn',
            'amortecimento',
            'Razão compressão/retorno fora da faixa recomendada',
            `Relação atual ${(compSobreRebD * 100).toFixed(0)}% diant. / ${(compSobreRebT * 100).toFixed(0)}% tras. (ideal entre 50% e 75%).`
        );
    }

    // 7. Freios
    const dFreioBias = Math.abs(s.freioBalanco - r.freioBalanco);
    const dFreioPressao = Math.abs(s.freioPressao - r.freioPressao);
    const freioBiasTraseiroExtremo = s.freioBalanco < 40 && s.freioBalanco < r.freioBalanco - 5;
    const freioBiasDianteiroExtremo = s.freioBalanco > Math.max(75, r.freioBalanco + 5);
    let penFreios = dFreioBias * 2.8 + dFreioPressao * 0.65;
    if (freioBiasTraseiroExtremo || freioBiasDianteiroExtremo) penFreios += 30;
    const scoreFreios = scoreFromPenalty(penFreios);

    if (freioBiasTraseiroExtremo) {
        addAlert(
            'critical',
            'freios',
            'Balanço de freio excessivamente traseiro (< 40%)',
            `Balanço em ${s.freioBalanco.toFixed(1)}% dianteiro eleva o risco de travamento traseiro e rodada em frenagem forte.`
        );
    } else if (freioBiasDianteiroExtremo) {
        addAlert(
            'critical',
            'freios',
            'Balanço de freio excessivamente dianteiro',
            `Balanço em ${s.freioBalanco.toFixed(1)}% dianteiro (referência ${r.freioBalanco.toFixed(1)}%) causa travamento prematuro na frente e aumenta a distância de parada.`
        );
    } else if (dFreioBias > 8) {
        addAlert(
            'warn',
            'freios',
            'Balanço de freio distante da transferência longitudinal',
            `Atual ${s.freioBalanco.toFixed(1)}% vs. referência ${r.freioBalanco.toFixed(1)}% dianteiro.`
        );
    }

    if (s.freioPressao > 145 || s.freioPressao < 70) {
        addAlert(
            'warn',
            'freios',
            'Pressão de freio fora da janela de modulação',
            `Pressão atual em ${s.freioPressao.toFixed(1)}% (referência ${r.freioPressao.toFixed(1)}%).`
        );
    }

    // 8. Diferencial
    let chavesDiffAtivas;
    if (e.transmissao === 'AWD') {
        chavesDiffAtivas = ['diffDiantAcel', 'diffDiantDesac', 'diffTrasAcel', 'diffTrasDesac', 'diffCentro'];
    } else if (e.transmissao === 'RWD') {
        chavesDiffAtivas = ['diffTrasAcel', 'diffTrasDesac'];
    } else {
        chavesDiffAtivas = ['diffDiantAcel', 'diffDiantDesac'];
    }

    const somaDesviosDiff = chavesDiffAtivas.reduce((acc, k) => acc + Math.abs(s[k] - r[k]), 0);
    const desvioMedioDiff = somaDesviosDiff / chavesDiffAtivas.length;
    let penDiff = desvioMedioDiff * 1.45;

    if (e.transmissao !== 'RWD' && s.diffDiantDesac > 30) {
        penDiff += 18;
        addAlert(
            'warn',
            'diferencial',
            'Desaceleração do diferencial dianteiro elevada',
            `Bloqueio dianteiro em desaceleração (${s.diffDiantDesac.toFixed(0)}%) acima de 30% tende a induzir substerço na entrada de curva.`
        );
    }
    if (e.transmissao !== 'FWD' && s.diffTrasAcel > 90 && e.estilo !== 'Drift' && e.estilo !== 'Arrancada') {
        penDiff += 15;
        addAlert(
            'warn',
            'diferencial',
            'Bloqueio traseiro em aceleração muito alto',
            `Diferencial traseiro em ${s.diffTrasAcel.toFixed(0)}% fora de Drift/Arrancada pode provocar sobresterço brusco na saída de curva.`
        );
    }
    const scoreDiferencial = scoreFromPenalty(penDiff);

    // Score consolidado
    const subsistemas = {
        pneus: scorePneus,
        alinhamento: scoreAlinhamento,
        arb: scoreArb,
        molas: scoreMolas,
        amortecimento: scoreAmortecimento,
        aerodinamica: scoreAero,
        freios: scoreFreios,
        diferencial: scoreDiferencial
    };

    const geral = Math.round(clamp(
        Object.keys(PESOS_SUBSISTEMAS).reduce((acc, k) => acc + subsistemas[k] * PESOS_SUBSISTEMAS[k], 0),
        0,
        100
    ));

    if (alertas.length === 0) {
        addAlert(
            'ok',
            'geral',
            'Setup equilibrado dentro dos parâmetros físicos',
            `Score geral ${geral}/100 para ${e.estilo} (${e.transmissao}, ${e.composto}). Nenhum desvio crítico detectado.`
        );
    }

    // Séries para gráficos
    const fracMolasAtual = kWheelD / Math.max(1e-6, kWheelD + kWheelT);
    const fracMolasIdeal = kWheelRefD / Math.max(1e-6, kWheelRefD + kWheelRefT);
    const fracRebAtual = s.retornoDianteiro / Math.max(1e-6, s.retornoDianteiro + s.retornoTraseiro);
    const fracRebIdeal = r.retornoDianteiro / Math.max(1e-6, r.retornoDianteiro + r.retornoTraseiro);
    const fracBumpAtual = s.compDianteira / Math.max(1e-6, s.compDianteira + s.compTraseira);
    const fracBumpIdeal = r.compDianteira / Math.max(1e-6, r.compDianteira + r.compTraseira);

    const balanceSeries = [
        makeBalanceEntry('Molas', fracMolasAtual, fracMolasIdeal),
        makeBalanceEntry('ARB', fracArbAtual, pctArbIdeal),
        makeBalanceEntry('Rebound', fracRebAtual, fracRebIdeal),
        makeBalanceEntry('Bump', fracBumpAtual, fracBumpIdeal),
        makeBalanceEntry('Aero', aeroFracAtual, aeroFracRef),
        makeBalanceEntry('Freio', s.freioBalanco / 100, r.freioBalanco / 100)
    ];

    // Curva de penalidade de distribuição de rolagem (60% ARB + 40% molas)
    const fracRollAtual = 0.60 * fracArbAtual + 0.40 * fracMolasAtual;
    const fracRollIdeal = 0.60 * pctArbIdeal + 0.40 * fracMolasIdeal;
    const currentDelta = roundTo(clamp(fracRollAtual - fracRollIdeal, -0.35, 0.35), 3);
    const currentGrip = calcularGripRolagem(currentDelta);

    const rollPenaltyCurve = [];
    for (let i = -6; i <= 6; i += 1) {
        const delta = roundTo(i * 0.05, 2);
        rollPenaltyCurve.push({
            delta,
            gripFactor: calcularGripRolagem(delta),
            label: rotuloDeltaRolagem(delta),
            atual: false
        });
    }
    rollPenaltyCurve.push({
        delta: currentDelta,
        gripFactor: currentGrip,
        label: 'Setup atual',
        atual: true
    });
    rollPenaltyCurve.sort((a, b) => (a.delta - b.delta) || (Number(a.atual) - Number(b.atual)));

    const subsystemScores = Object.keys(ROTULOS_SUBSISTEMAS).map((k) => ({
        subsistema: k,
        label: ROTULOS_SUBSISTEMAS[k],
        score: subsistemas[k]
    }));

    const diagnostico = {
        estilo: e.estilo,
        transmissao: e.transmissao,
        composto: e.composto,
        freqDiantHz: roundTo(freqAtualD, 2),
        freqTrasHz: roundTo(freqAtualT, 2),
        freqAlvoDiantHz: freqRefD,
        freqAlvoTrasHz: freqRefT,
        wheelRateDiantNmm: roundTo(kWheelD, 1),
        wheelRateTrasNmm: roundTo(kWheelT, 1),
        rakeCm: roundTo(rakeAtual, 1),
        downforceVmaxN: dfTotalN,
        fracRollDianteiraPct: roundTo(fracRollAtual * 100, 1),
        fracRollIdealPct: roundTo(fracRollIdeal * 100, 1),
        rollDelta: currentDelta,
        rollGripFactor: currentGrip,
        compSobreRetornoDiant: roundTo(compSobreRebD, 2),
        compSobreRetornoTras: roundTo(compSobreRebT, 2),
        freioBalancoAtualPct: roundTo(s.freioBalanco, 1),
        freioBalancoIdealPct: roundTo(r.freioBalanco, 1),
        aeroDianteiraAtualPct: roundTo(aeroFracAtual * 100, 1),
        aeroDianteiraIdealPct: roundTo(aeroFracRef * 100, 1)
    };

    return {
        score: {
            geral,
            subsistemas
        },
        alertas,
        charts: {
            balanceSeries,
            rollPenaltyCurve,
            subsystemScores
        },
        diagnostico
    };
}

module.exports = { avaliarSetup };
