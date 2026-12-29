// Constantes físicas e perfis (Suporte híbrido Forza Horizon kW/Nm/N·mm + Telemetria Clássica)
const K_ROLL_MOLA = 0.6;
const K_TRANSF_FREIO = 0.16;
const K_RAIO_RODA = 0.033;

const ATRITO_PNEU = {
    'Rua': { mu: 0.85, pressaoOtima: 2.05, janela: 0.40 },
    'Esportivo': { mu: 0.98, pressaoOtima: 1.95, janela: 0.35 },
    'Semi-Slick': { mu: 1.18, pressaoOtima: 1.85, janela: 0.30 },
    'Slick': { mu: 1.35, pressaoOtima: 1.75, janela: 0.25 },
    'Arrancada': { mu: 1.45, pressaoOtima: 1.50, janela: 0.25 },
    'Rally': { mu: 1.05, pressaoOtima: 1.65, janela: 0.35 },
};

const RANGE_CASTER = {
    'Circuito e Rua': [5.0, 6.8],
    'Corrida de Rua': [5.0, 6.8],
    'Circuito': [4.8, 7.0],
    'Drift': [6.0, 7.0],
    'Arrancada': [3.5, 6.0],
    'Rally': [3.5, 6.5],
};

const RANGE_TOE_DIANT = {
    'Circuito e Rua': [-0.10, 0.25],
    'Corrida de Rua': [-0.10, 0.25],
    'Circuito': [-0.10, 0.20],
    'Drift': [-0.50, 0.20],
    'Arrancada': [0.00, 0.40],
    'Rally': [-0.10, 0.30],
};

const RANGE_TOE_TRAS = {
    'Circuito e Rua': [0.05, 0.35],
    'Corrida de Rua': [0.05, 0.35],
    'Circuito': [0.05, 0.40],
    'Drift': [-0.20, 0.30],
    'Arrancada': [0.10, 0.50],
    'Rally': [0.00, 0.40],
};

const RANGE_RATIO_AMORT = {
    'Circuito e Rua': [0.45, 0.68],
    'Corrida de Rua': [0.42, 0.65],
    'Circuito': [0.48, 0.72],
    'Drift': [0.35, 0.68],
    'Arrancada': [0.35, 0.65],
    'Rally': [0.28, 0.60],
};

const PESOS_MODULOS = {
    'Circuito e Rua': { curva: 0.24, frenagem: 0.18, tracao: 0.16, pneus: 0.14, aero: 0.12, alinhamento: 0.08, amortecimento: 0.08 },
    'Corrida de Rua': { curva: 0.22, frenagem: 0.18, tracao: 0.18, pneus: 0.14, aero: 0.10, alinhamento: 0.08, amortecimento: 0.10 },
    'Circuito': { curva: 0.25, frenagem: 0.20, tracao: 0.10, pneus: 0.15, aero: 0.15, alinhamento: 0.10, amortecimento: 0.05 },
    'Drift': { curva: 0.10, frenagem: 0.05, tracao: 0.30, pneus: 0.15, aero: 0.05, alinhamento: 0.25, amortecimento: 0.10 },
    'Arrancada': { curva: 0.05, frenagem: 0.05, tracao: 0.40, pneus: 0.25, aero: 0.05, alinhamento: 0.08, amortecimento: 0.12 },
    'Rally': { curva: 0.20, frenagem: 0.10, tracao: 0.10, pneus: 0.15, aero: 0.05, alinhamento: 0.10, amortecimento: 0.30 },
};

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

function penalidade(valor, ideal, piorCaso, amplificador = 1.0) {
    const range = Math.abs(piorCaso - ideal);
    if (range === 0) return 0;
    return clamp((Math.abs(valor - ideal) / range) * amplificador, 0, 1);
}

function calcularScore(fatores) {
    const pesoTotal = fatores.reduce((s, f) => s + f.peso, 0);
    if (pesoTotal === 0) return 100;
    const penTotal = fatores.reduce((s, f) => s + f.peso * clamp(f.penalidade, 0, 1), 0);
    return Math.round(clamp(100 - (penTotal / pesoTotal) * 100, 0, 100));
}

function adicionarSe(lista, cond, tipo, modulo, titulo, msg, sugestao = null) {
    if (cond) lista.push({ tipo, modulo, titulo, msg, sugestao });
}

function obterLimitesAtivos() {
    if (typeof window !== 'undefined' && window.limitesAtuais) {
        return window.limitesAtuais;
    }
    return {
        molaDiantMin: 59.1, molaDiantMax: 295.5,
        molaTrasMin: 59.1, molaTrasMax: 295.5,
        alturaDiantMin: 12.1, alturaDiantMax: 14.8,
        alturaTrasMin: 10.8, alturaTrasMax: 13.5,
        aeroDiantMin: 94.0, aeroDiantMax: 179.0,
        aeroTrasMin: 112.0, aeroTrasMax: 219.0
    };
}

function criarFiltroCampos(setup) {
    const off = new Set(Array.isArray(setup && setup.camposDesativados) ? setup.camposDesativados : []);
    return {
        off,
        ativo: (...ids) => ids.every(id => !off.has(id)),
        algum: (...ids) => ids.some(id => !off.has(id))
    };
}

function computarValores(s, f = criarFiltroCampos(s)) {
    const lim = obterLimitesAtivos();

    // Conversão inteligente de unidades (kW <-> cv, Nm <-> kgfm)
    const unPot = s.unidadePotencia || 'kW';
    const potenciaKw = unPot === 'kW' ? s.potencia : (s.potencia / 1.35962);
    const potenciaCv = unPot === 'kW' ? (s.potencia * 1.35962) : s.potencia;

    const unTorq = s.unidadeTorque || 'Nm';
    const torqueNm = unTorq === 'Nm' ? s.torque : (s.torque * 9.80665);
    const torqueKgfm = unTorq === 'Nm' ? (s.torque / 9.80665) : s.torque;

    const fracDiant = s.pesoDianteira / 100;
    const fracTras = 1 - fracDiant;
    const massDiant = s.peso * fracDiant;
    const massTras = s.peso * fracTras;

    // Normalização de mola (suporta tanto escala 2..30 quanto escala Forza 59.1..295.5)
    const escalaForzaMola = (s.molaDianteira > 35 || s.molaTraseira > 35 || (lim.molaDiantMax && lim.molaDiantMax > 35));
    const molaDiantKgfMm = escalaForzaMola ? (s.molaDianteira / 9.80665) : s.molaDianteira;
    const molaTrasKgfMm = escalaForzaMola ? (s.molaTraseira / 9.80665) : s.molaTraseira;

    const pctMolaDiant = (lim.molaDiantMax > lim.molaDiantMin)
        ? clamp((s.molaDianteira - lim.molaDiantMin) / (lim.molaDiantMax - lim.molaDiantMin), 0, 1)
        : clamp(molaDiantKgfMm / 25, 0, 1);
    const pctMolaTras = (lim.molaTrasMax > lim.molaTrasMin)
        ? clamp((s.molaTraseira - lim.molaTrasMin) / (lim.molaTrasMax - lim.molaTrasMin), 0, 1)
        : clamp(molaTrasKgfMm / 25, 0, 1);

    const rollDiant = (f.ativo('arbDianteira') ? s.arbDianteira : 0) + (f.ativo('molaDianteira') ? molaDiantKgfMm * K_ROLL_MOLA : 0);
    const rollTras = (f.ativo('arbTraseira') ? s.arbTraseira : 0) + (f.ativo('molaTraseira') ? molaTrasKgfMm * K_ROLL_MOLA : 0);
    const rollTotal = rollDiant + rollTras;
    const propRollDiant = rollTotal > 0 ? rollDiant / rollTotal : 0.5;

    // Aerodinâmica: se já estiver em kgf direto (ex: 94-179 / 112-219), ajusta pela velocidade; senão aplica fator clássico
    const aeroDiretoKgf = (s.aeroDianteira > 60 || s.aeroTraseira > 60 || (lim.aeroDiantMin && lim.aeroDiantMin >= 50));
    const fatorVel = aeroDiretoKgf
        ? clamp(Math.pow((s.velocidadeMaxima || 300) / 300, 1.15), 0.65, 1.45)
        : Math.pow(s.velocidadeMaxima / 100, 2) * 1.5;

    const downfDiant = f.ativo('aeroDianteira') ? s.aeroDianteira * fatorVel : 0;
    const downfTras = f.ativo('aeroTraseira') ? s.aeroTraseira * fatorVel : 0;
    const downfTotal = downfDiant + downfTras;
    const aeroBalance = downfTotal > 1 ? downfDiant / downfTotal : fracDiant;

    const cargaDiant = massDiant + downfDiant;
    const cargaTras = massTras + downfTras;

    const perfPneu = ATRITO_PNEU[s.tipoPneu] || ATRITO_PNEU['Semi-Slick'];
    const mu = Math.max(perfPneu.mu, (s.gLateral || 1.1) * 0.92);
    const pressOtima = perfPneu.pressaoOtima;

    const cargaEixo = s.transmissao === 'FWD' ? cargaDiant
        : s.transmissao === 'RWD' ? cargaTras
            : (cargaDiant + cargaTras) * 0.92;

    const torqueMaxSemSpin = mu * cargaEixo * K_RAIO_RODA * (s.transmissao === 'AWD' ? 1.45 : 1.0);
    const ratioTracao = torqueMaxSemSpin > 0 ? torqueKgfm / torqueMaxSemSpin : 2;

    const transferPeso = (s.freioPressao / 100) * K_TRANSF_FREIO * s.peso;
    const biasIdeal = f.ativo('freioPressao')
        ? clamp(s.pesoDianteira - 1.5 + ((s.freioPressao - 100) * 0.04), 45, 65)
        : clamp(s.pesoDianteira - 1.5, 45, 65);

    const ratioDiantAtivo = f.ativo('retornoDianteiro', 'compDianteira');
    const ratioTrasAtivo = f.ativo('retornoTraseiro', 'compTraseira');
    const ratioDiant = s.retornoDianteiro > 0 ? s.compDianteira / s.retornoDianteiro : 1;
    const ratioTras = s.retornoTraseiro > 0 ? s.compTraseira / s.retornoTraseiro : 1;

    const fnDiant = massDiant > 0 ? (1 / (2 * Math.PI)) * Math.sqrt((molaDiantKgfMm * 9806.65) / massDiant) * 1.8 : 1;
    const fnTras = massTras > 0 ? (1 / (2 * Math.PI)) * Math.sqrt((molaTrasKgfMm * 9806.65) / massTras) * 1.8 : 1;

    const rake = s.alturaTraseira - s.alturaDianteira;
    const pctAltDiant = (lim.alturaDiantMax > lim.alturaDiantMin)
        ? clamp((s.alturaDianteira - lim.alturaDiantMin) / (lim.alturaDiantMax - lim.alturaDiantMin), 0, 1)
        : 0.5;
    const pctAltTras = (lim.alturaTrasMax > lim.alturaTrasMin)
        ? clamp((s.alturaTraseira - lim.alturaTrasMin) / (lim.alturaTrasMax - lim.alturaTrasMin), 0, 1)
        : 0.5;
    // Rake normalizado em relação aos limites de fábrica do chassi (positivo = traseira proporcionalmente mais alta que a frente)
    const rakeEfetivo = (lim.alturaDiantMin !== lim.alturaTrasMin)
        ? ((pctAltTras - pctAltDiant) * 3.0)
        : rake;

    return {
        potenciaKw, potenciaCv, torqueNm, torqueKgfm,
        molaDiantKgfMm, molaTrasKgfMm, pctMolaDiant, pctMolaTras,
        pctAltDiant, pctAltTras, rakeEfetivo,
        fracDiant, fracTras, massDiant, massTras, rollDiant, rollTras, rollTotal, propRollDiant,
        fatorVel, downfDiant, downfTras, downfTotal, aeroBalance, cargaDiant, cargaTras, cargaEixo,
        mu, pressOtima, torqueMaxSemSpin, ratioTracao, biasIdeal, ratioDiant, ratioTras, fnDiant, fnTras, rake,
        ratioDiantAtivo, ratioTrasAtivo,
    };
}

function avaliarBalancoCurva(s, c, f) {
    const alertas = [];
    // Para carros AWD com peso dianteiro elevado (ex: 55%), o balanço de rolagem ideal é ligeiramente mais neutro/traseiro (~46-52%) para ajudar o carro a apontar na curva
    const alvoRollDiant = (s.transmissao === 'AWD' && c.fracDiant > 0.52)
        ? (c.fracDiant - 0.06)
        : c.fracDiant;

    const delta = c.propRollDiant - alvoRollDiant;
    const modOver = s.posicaoMotor === 'Traseiro' ? 1.35 : 1.0;
    const modUnder = s.transmissao === 'FWD' ? 1.20 : 1.0;

    const penSub = delta > 0 ? penalidade(delta, 0, 0.25, modUnder) : 0;
    const penOver = delta < 0 ? penalidade(Math.abs(delta), 0, 0.22, modOver) : 0;

    let penAero = 0;
    if (c.downfTotal > 40) {
        const aeroIdeal = c.fracDiant - 0.08;
        penAero = penalidade(Math.abs(c.aeroBalance - aeroIdeal), 0, 0.30, 0.65);
    }

    const dp = (delta * 100).toFixed(1);
    const prd = (c.propRollDiant * 100).toFixed(0);
    const pfd = (c.fracDiant * 100).toFixed(0);

    const rollAtivo = f.algum('molaDianteira', 'molaTraseira', 'arbDianteira', 'arbTraseira');
    const aeroAtivo = f.algum('aeroDianteira', 'aeroTraseira');

    if (rollAtivo) {
        if (delta > 0.16 * modUnder) adicionarSe(alertas, true, 'danger', 'Balanço', 'Subesterço Crítico', `Rigidez dianteira representa ${prd}% do total com ${pfd}% de peso à frente.`, 'Reduza a ARB/Mola dianteira ou aumente a ARB traseira.');
        else if (delta > 0.07) adicionarSe(alertas, true, 'warning', 'Balanço', 'Tendência ao Subesterço', `Frente ${dp}% mais rígida que o alvo de rotação ideal para ${s.transmissao}.`, 'Aumente a Barra Estabilizadora traseira para ajudar a frente a contornar.');

        if (delta < -0.16) adicionarSe(alertas, true, 'danger', 'Balanço', 'Sobreesterço Crítico', `Traseira ${Math.abs(dp)}% mais rígida que deveria.`, 'Suavize a ARB traseira ou aumente a asa traseira.');
        else if (delta < -0.08) adicionarSe(alertas, true, 'warning', 'Balanço', 'Traseira Solta', `Traseira ${Math.abs(dp)}% mais rígida que o neutro.`);
    }

    const fatores = [];
    if (rollAtivo) fatores.push({ peso: 0.45, penalidade: penSub }, { peso: 0.45, penalidade: penOver });
    if (aeroAtivo) fatores.push({ peso: 0.10, penalidade: penAero });

    return { nome: 'Balanço de Curva', score: calcularScore(fatores), alertas, ativo: fatores.length > 0 };
}

function avaliarFrenagem(s, c, f) {
    const alertas = [];
    const deltaBias = s.freioBalanco - c.biasIdeal;
    const penBiasFront = deltaBias > 0 ? penalidade(deltaBias, 0, 20, 1.0) : 0;
    const penBiasRear = deltaBias < 0 ? penalidade(Math.abs(deltaBias), 0, 14, 1.0) : 0;

    const penPressao = penalidade(clamp(s.freioPressao, 50, 200), 105, 165, 0.80);

    const diveCritico = c.pctMolaDiant < 0.15 && s.freioBalanco > c.biasIdeal + 5;
    const penDive = diveCritico ? penalidade(0.15 - c.pctMolaDiant, 0, 0.15, 0.70) : 0;

    const biasAtivo = f.ativo('freioBalanco');
    const pressaoAtivo = f.ativo('freioPressao');
    const diveAtivo = biasAtivo && f.ativo('molaDianteira');

    if (biasAtivo) {
        if (deltaBias > 12) adicionarSe(alertas, true, 'danger', 'Freios', 'Travamento Dianteiro', `Balanço muito à frente (${s.freioBalanco}% vs ideal ~${c.biasIdeal.toFixed(0)}%).`);
        else if (deltaBias > 6) adicionarSe(alertas, true, 'warning', 'Freios', 'Bias Dianteiro Elevado', `Risco de travar as rodas dianteiras em frenagens fortes.`);
        if (deltaBias < -8) adicionarSe(alertas, true, 'danger', 'Freios', 'Instabilidade na Frenagem', `Excesso de freio traseiro destraciona a traseira na entrada de curva.`);
    }
    if (pressaoAtivo && s.freioPressao > 140) adicionarSe(alertas, true, 'warning', 'Freios', 'Pressão Muito Alta', `Fácil travamento sem ABS nas ondulações das ruas.`);
    if (diveAtivo && diveCritico) adicionarSe(alertas, true, 'danger', 'Freios', 'Mergulho de Frente (Brake Dive)', `Mola dianteira muito macia para o balanço de freio atual.`);

    const fatores = [];
    if (biasAtivo) fatores.push({ peso: 0.45, penalidade: Math.max(penBiasFront, penBiasRear) });
    if (pressaoAtivo) fatores.push({ peso: 0.35, penalidade: penPressao });
    if (diveAtivo) fatores.push({ peso: 0.20, penalidade: penDive });

    return { nome: 'Frenagem', score: calcularScore(fatores), alertas, ativo: fatores.length > 0 };
}

function avaliarTracao(s, c, f) {
    const alertas = [];
    const penTracao = penalidade(clamp(c.ratioTracao, 0, 2.2), 0.85, 1.85, 0.90);
    const penGeom = (s.transmissao === 'RWD' && s.posicaoMotor === 'Dianteiro' && s.pesoDianteira > 54) ? penalidade(s.pesoDianteira - 54, 0, 16, 0.55) : 0;
    const penDiffAwd = (s.transmissao === 'AWD' && (s.diffCentro < 50 || s.diffCentro > 85) && s.estiloPilotagem !== 'Drift')
        ? penalidade(Math.abs(s.diffCentro - 68), 0, 35, 0.65) : 0;
    const campoPressMotriz = s.transmissao === 'FWD' ? 'pneuDianteiro' : 'pneuTraseiro';
    const pressMotriz = s.transmissao === 'FWD' ? s.pneuDianteiro : s.pneuTraseiro;
    const penPressMotriz = penalidade(Math.abs(pressMotriz - c.pressOtima), 0, 0.55, 0.50);

    if (c.ratioTracao > 1.45) adicionarSe(alertas, true, 'danger', 'Tração', 'Excesso de Torque nas Rodas', `Torque elevado (${c.torqueNm.toFixed(0)} Nm) exige controle de acelerador ou pneu mais aderente.`, 'Use composto Semi-Slick/Slick ou ajuste o diferencial central AWD.');
    else if (c.ratioTracao > 1.15) adicionarSe(alertas, true, 'info', 'Tração', 'Alta Potência no Limite de Grip', `Os ${c.potenciaKw.toFixed(0)} kW (${c.potenciaCv.toFixed(0)} cv) trabalham no limite de aderência em marchas baixas.`);
    if (penDiffAwd > 0.35) adicionarSe(alertas, true, 'warning', 'Diferencial', 'Balanço Central AWD Sub-ótimo', `Para ${s.pesoDianteira}% de peso frontal, mantenha o diferencial central entre 62% e 75% traseiro.`);

    const fatores = [{ peso: 0.45, penalidade: penTracao }, { peso: 0.20, penalidade: penGeom }, { peso: 0.20, penalidade: penDiffAwd }];
    if (f.ativo(campoPressMotriz)) fatores.push({ peso: 0.15, penalidade: penPressMotriz });

    return { nome: 'Tração', score: calcularScore(fatores), alertas, ativo: true };
}

function avaliarPneus(s, c, f) {
    const alertas = [];
    const camberIdealDiant = clamp(-(s.gLateral * 1.35), -4.5, -0.5);
    const camberIdealTras = clamp(-(s.gLateral * 0.95), -3.0, -0.3);
    const defDiant = s.camberDianteiro - camberIdealDiant;
    const defTras = s.camberTraseiro - camberIdealTras;

    const penCamDiant = defDiant > 0 ? penalidade(defDiant, 0, 2.5, 1.00) : penalidade(Math.abs(defDiant), 0, 2.0, 0.65);
    const penCamTras = defTras > 0 ? penalidade(defTras, 0, 2.5, 0.85) : penalidade(Math.abs(defTras), 0, 2.0, 0.55);
    const penPresDiant = penalidade(Math.abs(s.pneuDianteiro - c.pressOtima), 0, 0.65, 0.85);
    const penPresTras = penalidade(Math.abs(s.pneuTraseiro - c.pressOtima), 0, 0.65, 0.85);

    // Verifica risco de bater chassi nas ruas da cidade
    const usoUrbano = Boolean(s.usoUrbano) || (s.estiloPilotagem || '').includes('Rua');
    const penAlturaUrbana = (usoUrbano && (c.pctAltDiant < 0.12 || c.pctAltTras < 0.12)) ? 0.65 : 0;

    const camDiantAtivo = f.ativo('camberDianteiro');
    const camTrasAtivo = f.ativo('camberTraseiro');
    const pneuDiantAtivo = f.ativo('pneuDianteiro');
    const pneuTrasAtivo = f.ativo('pneuTraseiro');
    const alturaAtiva = f.ativo('alturaDianteira', 'alturaTraseira');

    if (camDiantAtivo && defDiant > 0.9) adicionarSe(alertas, true, 'warning', 'Pneus', 'Pouca Cambagem Dianteira', `Para ${s.gLateral}G, use cerca de ${camberIdealDiant.toFixed(1)}° na dianteira.`);
    if (alturaAtiva && penAlturaUrbana > 0) adicionarSe(alertas, true, 'warning', 'Suspensão Urbana', 'Altura Muito Baixa para Ruas da Cidade', `Altura próxima do mínimo vai raspar o assoalho em desníveis urbanos a ${s.velocidadeMaxima} km/h.`, 'Suba a altura em +0.5 a +0.8 cm acima do mínimo.');

    const fatores = [];
    if (camDiantAtivo) fatores.push({ peso: 0.25, penalidade: penCamDiant });
    if (camTrasAtivo) fatores.push({ peso: 0.20, penalidade: penCamTras });
    if (pneuDiantAtivo && pneuTrasAtivo) fatores.push({ peso: 0.35, penalidade: Math.max(penPresDiant, penPresTras) });
    else if (pneuDiantAtivo) fatores.push({ peso: 0.35, penalidade: penPresDiant });
    else if (pneuTrasAtivo) fatores.push({ peso: 0.35, penalidade: penPresTras });
    if (alturaAtiva) fatores.push({ peso: 0.20, penalidade: penAlturaUrbana });

    return { nome: 'Contato com o Solo', score: calcularScore(fatores), alertas, ativo: fatores.length > 0 };
}

function avaliarAerodinamica(s, c, f) {
    const alertas = [];
    const aeroIdeal = c.fracDiant - 0.08;
    const penBalance = c.downfTotal > 25 ? penalidade(Math.abs(c.aeroBalance - aeroIdeal), 0, 0.30, 0.85) : 0;
    const penRake = c.rakeEfetivo < -1.0 ? penalidade(Math.abs(c.rakeEfetivo + 1.0), 0, 3.0, 0.75) : 0;
    const penMolaMacia = (c.downfTotal > 250 && c.pctMolaDiant < 0.20) ? 0.60 : 0;

    const aeroAtivo = f.algum('aeroDianteira', 'aeroTraseira');
    const alturaAtiva = f.ativo('alturaDianteira', 'alturaTraseira');
    const molaAtiva = f.ativo('molaDianteira');

    if (aeroAtivo && c.downfDiant > c.downfTras + 25) adicionarSe(alertas, true, 'danger', 'Aerodinâmica', 'Frente Muito Mais Carregada que Traseira', `Risco de sobreesterço de alta velocidade a ${s.velocidadeMaxima} km/h.`);
    if (molaAtiva && penMolaMacia > 0) adicionarSe(alertas, true, 'warning', 'Aerodinâmica', 'Molas Macias para o Downforce', `A pressão aerodinâmica a ${s.velocidadeMaxima} km/h vai comprimir a suspensão até o batente.`);

    const fatores = [];
    if (aeroAtivo) fatores.push({ peso: 0.50, penalidade: penBalance });
    if (alturaAtiva) fatores.push({ peso: 0.25, penalidade: penRake });
    if (molaAtiva) fatores.push({ peso: 0.25, penalidade: penMolaMacia });

    return { nome: 'Aerodinâmica', score: calcularScore(fatores), alertas, ativo: fatores.length > 0 };
}

function avaliarAlinhamento(s, c, f) {
    const alertas = [];
    const rCast = RANGE_CASTER[s.estiloPilotagem] || RANGE_CASTER['Circuito e Rua'];
    const rToeD = RANGE_TOE_DIANT[s.estiloPilotagem] || RANGE_TOE_DIANT['Circuito e Rua'];
    const rToeT = RANGE_TOE_TRAS[s.estiloPilotagem] || RANGE_TOE_TRAS['Circuito e Rua'];

    const penCaster = s.casterDianteiro < rCast[0] ? penalidade(rCast[0] - s.casterDianteiro, 0, 3.0, 1.00) : s.casterDianteiro > rCast[1] ? penalidade(s.casterDianteiro - rCast[1], 0, 1.5, 0.60) : 0;
    const penToeD = s.toeDianteiro < rToeD[0] ? penalidade(rToeD[0] - s.toeDianteiro, 0, 0.50, 0.80) : s.toeDianteiro > rToeD[1] ? penalidade(s.toeDianteiro - rToeD[1], 0, 0.50, 0.75) : 0;
    const penToeT = s.toeTraseiro < rToeT[0] ? penalidade(rToeT[0] - s.toeTraseiro, 0, 0.50, 1.00) : s.toeTraseiro > rToeT[1] ? penalidade(s.toeTraseiro - rToeT[1], 0, 0.40, 0.65) : 0;

    const toeTAtivo = f.ativo('toeTraseiro');
    const casterAtivo = f.ativo('casterDianteiro');
    const toeDAtivo = f.ativo('toeDianteiro');

    if (casterAtivo && s.casterDianteiro < rCast[0] - 0.5) adicionarSe(alertas, true, 'warning', 'Alinhamento', 'Caster Baixo', `Pouco ganho dinâmico de cambagem e menor estabilidade a ${s.velocidadeMaxima} km/h.`);
    if (toeTAtivo && s.toeTraseiro < rToeT[0]) adicionarSe(alertas, true, 'danger', 'Alinhamento', 'Toe-Out Traseiro Perigoso', `Deixa a traseira arisca em retas de alta velocidade.`);

    const fatores = [];
    if (toeTAtivo) fatores.push({ peso: 0.40, penalidade: penToeT });
    if (casterAtivo) fatores.push({ peso: 0.35, penalidade: penCaster });
    if (toeDAtivo) fatores.push({ peso: 0.25, penalidade: penToeD });

    return { nome: 'Alinhamento', score: calcularScore(fatores), alertas, ativo: fatores.length > 0 };
}

function avaliarAmortecimento(s, c, f) {
    const alertas = [];
    const rRange = RANGE_RATIO_AMORT[s.estiloPilotagem] || RANGE_RATIO_AMORT['Circuito e Rua'];

    const calcPenRatio = (ratio) => ratio < rRange[0] ? penalidade(rRange[0] - ratio, 0, 0.35, 1.00) : ratio > rRange[1] ? penalidade(ratio - rRange[1], 0, 0.40, 1.00) : 0;
    const penRatioDiant = calcPenRatio(c.ratioDiant);
    const penRatioTras = calcPenRatio(c.ratioTras);

    const razaoMola = c.molaTrasKgfMm > 0 ? c.molaDiantKgfMm / c.molaTrasKgfMm : 1;
    const razaoAmortIdeal = Math.sqrt(razaoMola);
    const razaoAmortReal = (s.compTraseira + s.retornoTraseiro) > 0 ? (s.compDianteira + s.retornoDianteiro) / (s.compTraseira + s.retornoTraseiro) : 1;
    const penCoerencia = penalidade(Math.abs(razaoAmortReal - razaoAmortIdeal), 0, 0.90, 0.65);

    const usoUrbano = Boolean(s.usoUrbano) || (s.estiloPilotagem || '').includes('Rua');
    const compDiantAtivo = f.ativo('compDianteira');
    const compTrasAtivo = f.ativo('compTraseira');
    const compAtiva = compDiantAtivo || compTrasAtivo;
    const compDura = (compDiantAtivo && s.compDianteira > 9.5) || (compTrasAtivo && s.compTraseira > 9.5);
    const penRuaDura = (usoUrbano && compDura) ? 0.55 : 0;

    const diantAtivo = f.ativo('retornoDianteiro', 'compDianteira') && c.ratioDiantAtivo;
    const trasAtivo = f.ativo('retornoTraseiro', 'compTraseira') && c.ratioTrasAtivo;

    if (diantAtivo && c.ratioDiant > rRange[1] + 0.10) adicionarSe(alertas, true, 'warning', 'Amortecimento', 'Compressão Dianteira Muito Dura', `Faz o pneu quicar em zebras e asfalto irregular da cidade.`);
    if (compAtiva && penRuaDura > 0) adicionarSe(alertas, true, 'warning', 'Amortecimento Urbano', 'Compressão Rígida para Ruas da Cidade', `Para uso urbano, mantenha a compressão entre 5.0 e 7.5 para copiar o asfalto.`);

    const fatores = [];
    if (diantAtivo) fatores.push({ peso: 0.30, penalidade: penRatioDiant });
    if (trasAtivo) fatores.push({ peso: 0.30, penalidade: penRatioTras });
    if (diantAtivo && trasAtivo) fatores.push({ peso: 0.25, penalidade: penCoerencia });
    if (compAtiva) fatores.push({ peso: 0.15, penalidade: penRuaDura });

    return { nome: 'Amortecimento', score: calcularScore(fatores), alertas, ativo: fatores.length > 0 };
}

function avaliarCoerenciaGlobal(s, c, f) {
    const alertas = [];
    let penGlobal = 0;

    const incompativeis = {
        'Circuito': ['Arrancada'],
        'Circuito e Rua': ['Arrancada'],
        'Corrida de Rua': ['Arrancada'],
        'Drift': ['Arrancada'],
        'Rally': ['Slick', 'Arrancada'],
        'Arrancada': ['Rally']
    };
    if ((incompativeis[s.estiloPilotagem] || []).includes(s.tipoPneu)) {
        adicionarSe(alertas, true, 'warning', 'Coerência', 'Composto Inadequado para Modalidade', `O pneu ${s.tipoPneu} prejudica o desempenho em ${s.estiloPilotagem}.`);
        penGlobal += 0.28;
    }

    if (f.ativo('molaTraseira', 'molaDianteira') && s.transmissao === 'FWD' && s.molaTraseira > s.molaDianteira * 1.6) {
        adicionarSe(alertas, true, 'warning', 'Coerência', 'Suspensão Desbalanceada', `Amplificará a instabilidade.`);
        penGlobal += 0.18;
    }

    return { nome: 'Coerência Global', score: calcularScore([{ peso: 1.0, penalidade: clamp(penGlobal, 0, 1) }]), alertas, ativo: true };
}

function gerarDiagnosticos(setup) {
    const s = {
        diffDiantAcel: 28, diffDiantDesac: 8, diffTrasAcel: 68, diffTrasDesac: 22, diffCentro: 68,
        posicaoMotor: 'Dianteiro', casterDianteiro: 6.2, toeTraseiro: 0.15, toeDianteiro: 0.10,
        camberTraseiro: -1.3, freioPressao: 105, torque: 1069, unidadePotencia: 'kW', unidadeTorque: 'Nm',
        ...setup
    };
    const f = criarFiltroCampos(s);
    const c = computarValores(s, f);

    const modulos = [
        avaliarBalancoCurva(s, c, f), avaliarFrenagem(s, c, f), avaliarTracao(s, c, f), avaliarPneus(s, c, f),
        avaliarAerodinamica(s, c, f), avaliarAlinhamento(s, c, f), avaliarAmortecimento(s, c, f), avaliarCoerenciaGlobal(s, c, f)
    ];

    const pesos = PESOS_MODULOS[s.estiloPilotagem] || PESOS_MODULOS['Circuito e Rua'];
    const chaves = ['curva', 'frenagem', 'tracao', 'pneus', 'aero', 'alinhamento', 'amortecimento'];

    let scoreAcum = 0; let pesoAcum = 0;
    modulos.slice(0, 7).forEach((m, i) => {
        if (m.ativo === false) return;
        const p = pesos[chaves[i]] || 0.10;
        scoreAcum += m.score * p;
        pesoAcum += p;
    });

    if (modulos[7].ativo !== false) { scoreAcum += modulos[7].score * 0.10; pesoAcum += 0.10; }
    const scoreFinal = pesoAcum > 0 ? Math.round(clamp(scoreAcum / pesoAcum, 0, 100)) : 100;

    const PRIORIDADE = { danger: 0, warning: 1, info: 2, success: 3 };
    const todosAlertas = modulos.flatMap(m => m.alertas).sort((a, b) => PRIORIDADE[a.tipo] - PRIORIDADE[b.tipo]);

    if (todosAlertas.length === 0 && pesoAcum === 0) {
        todosAlertas.push({
            tipo: 'info',
            modulo: 'Sistema',
            titulo: 'Ajustes do Painel Desativados',
            msg: 'Todos os valores do painel manual estão desativados: o score considera apenas a ficha técnica base do veículo.',
            sugestao: 'Ative os campos que deseja avaliar no seletor ao lado de cada valor.'
        });
    } else if (todosAlertas.length === 0) {
        todosAlertas.push({
            tipo: 'success',
            modulo: 'Sistema',
            titulo: 'Setup de Alta Performance Calibrado',
            msg: `Todos os sistemas (Suspensão, Alinhamento, Aero e Diferencial) estão otimizados para ${s.estiloPilotagem}.`,
            sugestao: 'Pronto para acelerar nas ruas e no circuito.'
        });
    }

    return { alertas: todosAlertas, scoreFinal, modulos: modulos.map(m => ({ nome: m.nome, score: m.score })) };
}