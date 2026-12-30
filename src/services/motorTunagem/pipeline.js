/**
 * Pipeline de tunagem (Horizon Tuning).
 *
 *   1. normalizarCampos()  -> enabled / currentValue / minValue / maxValue / lockedReason
 *   2. validarVeiculo()    -> consistência da ficha antes de avançar
 *   3. executarMotor()     -> valores determinísticos só nos campos habilitados
 *   4. aplicarRevisaoAgente() -> pente fino do agente, descartando campos travados
 *   5. montarChangelog()   -> { field, before, after, source, reason }
 *   6. montarSummary()     -> resumo executivo com trade-offs
 *
 * Regra dura: campo com enabled === false (ou não computável) nunca é alterado
 * nem pelo motor nem pelo agente; o valor atual é preservado.
 */

const { CAMPOS, GRUPOS, CAMPOS_POR_CHAVE, resolverChave } = require('./campos');
const { calcularSetupFisico } = require('../motorTunagem');
const { normalizarLimites } = require('../../controllers/carController');
const { roundTo, clamp } = require('./util');
const { ESTILOS, COMPOSTOS } = require('./constantes');

const TRANSMISSOES = ['AWD', 'RWD', 'FWD'];
const POSICOES = ['Dianteiro', 'Central', 'Traseiro'];

const CENARIOS = {
    'circuito': 'Circuito',
    'pista': 'Circuito',
    'rua': 'Circuito e Rua',
    'ruas': 'Circuito e Rua',
    'circuito e rua': 'Circuito e Rua',
    'asfalto irregular': 'Rally',
    'irregular': 'Rally',
    'rally': 'Rally',
    'drift': 'Drift',
    'arrancada': 'Arrancada'
};

function numero(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
}

function limitesDoCampo(def, lim) {
    const min = def.minFixo !== undefined
        ? def.minFixo
        : numero(lim[def.minKey], numero(lim[def.minFallback], 0));
    const max = def.maxFixo !== undefined
        ? def.maxFixo
        : numero(lim[def.maxKey], numero(lim[def.maxFallback], 1));
    return { min, max };
}

function ajustarAoStep(valor, min, max, step, dec) {
    const base = clamp(valor, min, max);
    if (!step || step <= 0) return roundTo(base, dec);
    const passos = Math.round((base - min) / step);
    const snapped = min + passos * step;
    return roundTo(clamp(snapped, min, max), dec);
}

function normalizarCenario(valor) {
    const bruto = String(valor || '').trim();
    if (ESTILOS[bruto]) return bruto;
    const mapa = CENARIOS[bruto.toLowerCase()];
    return mapa && ESTILOS[mapa] ? mapa : null;
}

/**
 * Valida a ficha do veículo (aba 1) antes de liberar a aba 2.
 */
function validarVeiculo(vehicle = {}) {
    const erros = [];
    const avisos = [];

    const cenario = normalizarCenario(vehicle.estiloPilotagem || vehicle.cenario || 'Circuito e Rua');
    const transmissao = String(vehicle.transmissao || 'AWD').toUpperCase();
    const posicaoMotor = String(vehicle.posicaoMotor || vehicle.layout || 'Dianteiro');
    const tipoPneu = String(vehicle.tipoPneu || 'Semi-Slick');

    const v = {
        nomeCarro: String(vehicle.nomeCarro || vehicle.modelo || vehicle.nome || 'Veículo').trim(),
        classePI: String(vehicle.classePI || vehicle.classe || '').trim(),
        transmissao,
        posicaoMotor,
        potencia: numero(vehicle.potencia, NaN),
        torque: numero(vehicle.torque, NaN),
        peso: numero(vehicle.peso, NaN),
        pesoDianteira: numero(vehicle.pesoDianteira, NaN),
        velocidadeMaxima: numero(vehicle.velocidadeMaxima, NaN),
        estiloPilotagem: cenario || String(vehicle.estiloPilotagem || ''),
        tipoPneu,
        usoUrbano: Boolean(vehicle.usoUrbano) || cenario === 'Circuito e Rua' || cenario === 'Rally',
        marchas: numero(vehicle.marchas, 6),
        rpmLimite: numero(vehicle.rpmLimite, 8000),
        cilindrada: numero(vehicle.cilindrada, 2.0),
        acel0a97: numero(vehicle.acel0a97, 3.5),
        acel0a161: numero(vehicle.acel0a161, 8.0),
        gLateral: numero(vehicle.gLateral, 1.1)
    };

    if (!v.nomeCarro) erros.push({ campo: 'modelo', mensagem: 'Informe o modelo do carro.' });
    if (!(v.potencia > 0) || v.potencia > 3000) erros.push({ campo: 'potencia', mensagem: 'Potência deve estar entre 1 e 3000 kW.' });
    if (!(v.torque > 0) || v.torque > 3000) erros.push({ campo: 'torque', mensagem: 'Torque deve estar entre 1 e 3000 Nm.' });
    if (!(v.peso >= 300) || v.peso > 4000) erros.push({ campo: 'peso', mensagem: 'Peso deve estar entre 300 e 4000 kg.' });
    if (!(v.pesoDianteira >= 30) || v.pesoDianteira > 70) erros.push({ campo: 'pesoDianteira', mensagem: 'Distribuição de peso dianteira deve estar entre 30% e 70%.' });
    if (!(v.velocidadeMaxima >= 50) || v.velocidadeMaxima > 600) erros.push({ campo: 'velocidadeMaxima', mensagem: 'Velocidade máxima deve estar entre 50 e 600 km/h.' });
    if (!TRANSMISSOES.includes(v.transmissao)) erros.push({ campo: 'transmissao', mensagem: 'Tração deve ser AWD, RWD ou FWD.' });
    if (!POSICOES.includes(v.posicaoMotor)) erros.push({ campo: 'posicaoMotor', mensagem: 'Layout do motor deve ser Dianteiro, Central ou Traseiro.' });
    if (!cenario) erros.push({ campo: 'cenario', mensagem: 'Cenário inválido. Use Circuito, Rua, Asfalto irregular ou Drift.' });
    if (!COMPOSTOS[v.tipoPneu]) erros.push({ campo: 'tipoPneu', mensagem: 'Composto de pneu desconhecido.' });
    if (!(v.marchas >= 1) || v.marchas > 10) erros.push({ campo: 'marchas', mensagem: 'Limite de marchas deve estar entre 1 e 10.' });
    if (!(v.rpmLimite >= 1000) || v.rpmLimite > 12000) erros.push({ campo: 'rpmLimite', mensagem: 'Limite de giro deve estar entre 1000 e 12000 rpm.' });

    if (v.transmissao === 'FWD' && v.pesoDianteira < 55) {
        avisos.push('Tração FWD com menos de 55% do peso na dianteira tende a perder aderência na saída de curva.');
    }
    if (v.peso > 1800 && v.potencia < 250) {
        avisos.push('Relação peso/potência baixa: o motor prioriza estabilidade em vez de tempo de volta.');
    }

    return { ok: erros.length === 0, vehicle: v, erros, avisos };
}

/**
 * Normaliza os campos da aba 2. Aceita { chave: {...} } ou { chave: numero }.
 */
function normalizarCampos(fieldsInput = {}, limitesRaw = {}) {
    const lim = normalizarLimites(limitesRaw || {});
    const entrada = {};

    if (fieldsInput && typeof fieldsInput === 'object') {
        Object.keys(fieldsInput).forEach(k => {
            const canon = resolverChave(k);
            if (!canon) return;
            const v = fieldsInput[k];
            entrada[canon] = (v && typeof v === 'object' && !Array.isArray(v)) ? v : { currentValue: v };
        });
    }

    const campos = {};
    const erros = [];

    CAMPOS.forEach(def => {
        const e = entrada[def.chave] || {};
        const padrao = limitesDoCampo(def, lim);
        const minValue = numero(e.minValue, padrao.min);
        const maxValue = numero(e.maxValue, padrao.max);
        const computavel = def.computavel !== false;
        const enabled = computavel ? (e.enabled === undefined ? true : Boolean(e.enabled)) : false;
        const brutoAtual = numero(e.currentValue, minValue);

        let lockedReason = typeof e.lockedReason === 'string' && e.lockedReason.trim()
            ? e.lockedReason.trim()
            : '';

        if (minValue > maxValue) {
            erros.push({
                field: def.chave,
                tipo: 'FAIXA_INVALIDA',
                mensagem: `${def.rotulo}: mínimo ${minValue} maior que o máximo ${maxValue}.`
            });
        }

        if (!computavel) {
            lockedReason = lockedReason || 'Parâmetro de contexto (não calculado pelo motor).';
        } else if (!enabled) {
            lockedReason = lockedReason || 'Desativado pelo usuário.';
        }

        let currentValue;
        if (!computavel || !enabled) {
            // Campo travado: o valor atual é preservado exatamente como veio.
            currentValue = brutoAtual;
        } else {
            if (brutoAtual < minValue - 1e-9 || brutoAtual > maxValue + 1e-9) {
                erros.push({
                    field: def.chave,
                    tipo: 'VALOR_FORA_DA_FAIXA',
                    mensagem: `${def.rotulo}: valor atual ${brutoAtual} fora da faixa [${minValue}, ${maxValue}].`
                });
            }
            currentValue = ajustarAoStep(brutoAtual, minValue, maxValue, def.step, def.dec);
        }

        campos[def.chave] = {
            chave: def.chave,
            rotulo: def.rotulo,
            grupo: def.grupo,
            unidade: def.unidade,
            dec: def.dec,
            step: def.step,
            computavel,
            enabled,
            currentValue,
            minValue,
            maxValue,
            lockedReason
        };
    });

    return { campos, erros, limites: lim };
}

/**
 * Motor determinístico: calcula apenas os campos habilitados, dentro da faixa.
 */
function executarMotor(vehicle, campos, lim) {
    const resultado = calcularSetupFisico(vehicle, lim, '');
    const base = resultado.setup || {};
    const values = {};
    const sources = {};
    const reasons = {};
    const skippedFields = [];

    CAMPOS.forEach(def => {
        const c = campos[def.chave];

        if (!c.computavel || !c.enabled) {
            values[def.chave] = c.currentValue;
            sources[def.chave] = 'locked';
            reasons[def.chave] = c.lockedReason;
            skippedFields.push({ field: def.chave, motivo: c.lockedReason });
            return;
        }

        const bruto = numero(base[def.chave], c.currentValue);
        values[def.chave] = ajustarAoStep(
            roundTo(clamp(bruto, c.minValue, c.maxValue), def.dec),
            c.minValue, c.maxValue, def.step, def.dec
        );
        sources[def.chave] = 'engine';
        reasons[def.chave] = 'Valor calculado pelo motor físico dentro da faixa permitida.';
    });

    return {
        values,
        sources,
        reasons,
        skippedFields,
        diagnostico: resultado.diagnostico,
        formulas: resultado.formulas
    };
}

/**
 * Pente fino do agente: aceita ajustes só nos campos habilitados.
 * Tentativa de alterar campo travado é descartada e registrada em warnings.
 */
function aplicarRevisaoAgente({ agentValues, agentReasons, campos, engineValues }) {
    const finalValues = {};
    const sources = {};
    const reasons = {};
    const warnings = [];
    const valores = agentValues && typeof agentValues === 'object' ? agentValues : {};
    const justificativas = agentReasons && typeof agentReasons === 'object' ? agentReasons : {};

    CAMPOS.forEach(def => {
        const c = campos[def.chave];
        const chaveAgente = resolverChave(def.chave);
        const proposto = valores[def.chave] !== undefined ? valores[def.chave] : valores[chaveAgente];

        if (!c.computavel || !c.enabled) {
            finalValues[def.chave] = c.currentValue;
            sources[def.chave] = 'locked';
            reasons[def.chave] = c.lockedReason;

            if (proposto !== undefined && proposto !== null && Number.isFinite(Number(proposto))
                && Math.abs(Number(proposto) - Number(c.currentValue)) > 1e-9) {
                warnings.push({
                    field: def.chave,
                    tipo: 'CAMPO_BLOQUEADO',
                    mensagem: `Agente tentou alterar ${def.chave} para ${proposto}, mas o campo está travado (${c.lockedReason}). Valor mantido em ${c.currentValue}.`
                });
            }
            return;
        }

        const base = engineValues[def.chave];
        let valor = base;
        let origem = 'engine';
        let motivo = 'Valor do motor de cálculo.';

        if (proposto !== undefined && proposto !== null && Number.isFinite(Number(proposto))) {
            const bruto = Number(proposto);
            const limitado = clamp(bruto, c.minValue, c.maxValue);
            if (Math.abs(limitado - bruto) > 1e-9) {
                warnings.push({
                    field: def.chave,
                    tipo: 'FORA_DA_FAIXA',
                    mensagem: `Agente propôs ${bruto} para ${def.chave}, fora da faixa [${c.minValue}, ${c.maxValue}]. Ajustado para ${limitado}.`
                });
            }
            const ajustado = ajustarAoStep(roundTo(limitado, def.dec), c.minValue, c.maxValue, def.step, def.dec);
            if (Math.abs(ajustado - base) > 1e-9) {
                valor = ajustado;
                origem = 'agent';
                motivo = justificativas[def.chave] || 'Ajuste do agente revisor.';
            } else if (justificativas[def.chave]) {
                motivo = justificativas[def.chave];
            }
        }

        finalValues[def.chave] = valor;
        sources[def.chave] = origem;
        reasons[def.chave] = motivo;
    });

    return { finalValues, sources, reasons, warnings };
}

function montarChangelog(campos, finalValues, sources, reasons) {
    return CAMPOS.map(def => {
        const c = campos[def.chave];
        const before = c.currentValue;
        const after = finalValues[def.chave];
        return {
            field: def.chave,
            label: def.rotulo,
            unit: def.unidade,
            before,
            after,
            delta: roundTo(Number(after) - Number(before), def.dec),
            source: sources[def.chave],
            reason: reasons[def.chave] || ''
        };
    });
}

function montarSummary({ vehicle, changelog, campos, agentSummary }) {
    const alterados = changelog.filter(c => c.source !== 'locked' && Math.abs(c.after - c.before) > 1e-9);
    const doMotor = alterados.filter(c => c.source === 'engine');
    const doAgente = alterados.filter(c => c.source === 'agent');
    const travados = changelog.filter(c => c.source === 'locked');

    const partes = [];
    if (agentSummary && String(agentSummary).trim()) {
        partes.push(String(agentSummary).trim());
    }

    partes.push(
        `${alterados.length} de ${changelog.length} campos mudaram: ${doMotor.length} pelo motor de cálculo e ${doAgente.length} no pente fino do agente; ${travados.length} permaneceram travados.`
    );

    const tradeoffs = [];
    const tracao = vehicle.transmissao || 'AWD';
    const pesoDianteira = vehicle.pesoDianteira || 55;
    if (tracao === 'AWD') {
        tradeoffs.push(`tração AWD com ${pesoDianteira}% do peso na dianteira: o diferencial central reparte o torque para conter o subesterço`);
    } else if (tracao === 'RWD') {
        tradeoffs.push(`tração RWD com ${pesoDianteira}% do peso na dianteira: prioridade em tração na saída de curva e controle do sobresterço`);
    } else {
        tradeoffs.push(`tração FWD com ${pesoDianteira}% do peso na dianteira: o ajuste busca conter o subesterço na entrada de curva`);
    }

    if (vehicle.usoUrbano) {
        tradeoffs.push('piso irregular: altura e compressão mais macias preservam curso de suspensão e contato do pneu');
    } else {
        tradeoffs.push('pista fechada: altura e amortecedores mais firmes reduzem a rolagem da carroceria');
    }

    if (travados.length) {
        tradeoffs.push(`campos travados (${travados.map(t => t.field).join(', ')}) mantêm o valor atual e ficam fora do cálculo`);
    }

    partes.push(`Trade-offs: ${tradeoffs.join('; ')}.`);

    return partes.join(' ');
}

/**
 * Executa o pipeline completo (motor e, opcionalmente, revisão do agente).
 */
function rodarPipeline(opcoes = {}) {
    const { vehicle, fields, limites, mode = 'engine', agentValues, agentReasons, agentSummary } = opcoes;
    const normalizado = normalizarCampos(fields || {}, limites || {});
    const campos = normalizado.campos;
    const motor = executarMotor(vehicle, campos, normalizado.limites);

    let finalValues = { ...motor.values };
    let sources = { ...motor.sources };
    let reasons = { ...motor.reasons };
    const warnings = [];
    let stage = 'engine';

    if (mode !== 'engine') {
        const revisao = aplicarRevisaoAgente({
            agentValues,
            agentReasons,
            campos,
            engineValues: motor.values
        });
        finalValues = revisao.finalValues;
        sources = revisao.sources;
        reasons = revisao.reasons;
        warnings.push(...revisao.warnings);
        stage = 'agent';
    }

    const changelog = montarChangelog(campos, finalValues, sources, reasons);
    const summary = montarSummary({ vehicle, changelog, campos, agentSummary });

    return {
        ok: normalizado.erros.length === 0,
        stage,
        erros: normalizado.erros,
        finalValues,
        engineValues: motor.values,
        changelog,
        summary,
        skippedFields: motor.skippedFields,
        warnings,
        diagnostico: motor.diagnostico,
        formulas: motor.formulas,
        campos,
        grupos: GRUPOS
    };
}

module.exports = {
    CAMPOS,
    GRUPOS,
    CAMPOS_POR_CHAVE,
    resolverChave,
    validarVeiculo,
    normalizarCampos,
    executarMotor,
    aplicarRevisaoAgente,
    montarChangelog,
    montarSummary,
    rodarPipeline,
    normalizarCenario,
    ajustarAoStep
};
