/**
 * Controller do pipeline de tunagem (Horizon Tuning).
 *
 * POST /api/gemini/pipeline
 *   body: { vehicle, fields, limites?, mode: 'engine' | 'agent' | 'full', instrucao?, apiKeyOverride? }
 *   - mode 'engine': só o motor determinístico (sem custo de API).
 *   - mode 'agent' | 'full': motor + pente fino do agente Gemini, com validação
 *     que descarta qualquer alteração em campo travado (enabled === false).
 *
 * GET /api/gemini/pipeline/demo
 *   roda o pipeline com uma ficha de exemplo e aero travado (verificação rápida).
 */

const { GoogleGenAI } = require('@google/genai');
const { lerSettingsBanco } = require('./settingsController');
const { normalizarLimites } = require('./carController');
const { CAMPOS } = require('../services/motorTunagem/campos');
const { validarVeiculo, normalizarCampos, rodarPipeline } = require('../services/motorTunagem/pipeline');

function montarPromptAgente({ vehicle, base, instrucao }) {
    const linhas = CAMPOS.map(def => {
        const c = base.campos[def.chave];
        const estado = c.enabled ? 'HABILITADO' : `TRAVADO (${c.lockedReason})`;
        return `- ${def.chave} | ${def.rotulo} (${def.unidade}) | ${estado} | atual=${c.currentValue} | faixa=[${c.minValue}, ${c.maxValue}] | motor=${base.engineValues[def.chave]}`;
    }).join('\n');

    return `Ficha do veículo (Forza Horizon 6):
- Modelo: ${vehicle.nomeCarro} | Classe/PI: ${vehicle.classePI || 'n/d'}
- Tração: ${vehicle.transmissao} | Layout do motor: ${vehicle.posicaoMotor}
- Potência: ${vehicle.potencia} kW | Torque: ${vehicle.torque} Nm | Peso: ${vehicle.peso} kg (${vehicle.pesoDianteira}% dianteiro)
- Velocidade máxima de referência: ${vehicle.velocidadeMaxima} km/h
- Cenário: ${vehicle.estiloPilotagem} | Pneu: ${vehicle.tipoPneu}
- Câmbio: ${vehicle.marchas} marchas, limite ${vehicle.rpmLimite} rpm
- Observação do piloto: ${instrucao || 'nenhuma'}

Setup base calculado pelo motor físico local (NÃO recalcule do zero, faça pente fino):
${JSON.stringify(base.engineValues, null, 2)}

Campos e limites (respeite enabled, minValue e maxValue):
${linhas}

Regras obrigatórias:
1. Só devolva valores em finalValues para campos HABILITADOS. Campo TRAVADO é proibido: não altere e não inclua.
2. Todo valor deve ficar dentro de [minValue, maxValue] e respeitar o passo do campo.
3. Só altere um campo quando houver motivo técnico real; se o valor do motor estiver correto, repita-o.
4. justificativas: uma frase objetiva por campo alterado, citando a grandeza física envolvida.
5. summary: 2 a 4 frases com o resumo executivo e os trade-offs (tração, estabilidade em piso irregular, saída de curva).
6. Responda em português do Brasil, apenas no JSON do schema.`;
}

function montarSchemaAgente(base) {
    const propsFinal = {};
    const propsJust = {};
    const obrigatorios = [];

    CAMPOS.forEach(def => {
        const c = base.campos[def.chave];
        if (!c.enabled || !c.computavel) return;
        propsFinal[def.chave] = { type: 'number' };
        propsJust[def.chave] = { type: 'string' };
        obrigatorios.push(def.chave);
    });

    return {
        type: 'object',
        properties: {
            finalValues: {
                type: 'object',
                properties: propsFinal,
                required: obrigatorios
            },
            justificativas: {
                type: 'object',
                properties: propsJust
            },
            summary: { type: 'string' }
        },
        required: ['finalValues', 'summary']
    };
}

function respostaBase(base, extra = {}) {
    return {
        ok: true,
        stage: base.stage,
        finalValues: base.finalValues,
        engineValues: base.engineValues,
        agentValues: extra.agentValues !== undefined ? extra.agentValues : null,
        changelog: base.changelog,
        summary: base.summary,
        skippedFields: base.skippedFields,
        warnings: base.warnings,
        diagnostico: base.diagnostico,
        formulas: base.formulas,
        campos: base.campos,
        vehicle: extra.vehicle,
        ...extra
    };
}

const pipelineController = {
    executar: async (req, res) => {
        try {
            const body = req.body || {};
            const mode = ['engine', 'agent', 'full'].includes(body.mode) ? body.mode : 'full';
            const settings = await lerSettingsBanco();
            const lim = normalizarLimites({ ...settings, ...(body.limites || {}) });

            const validacao = validarVeiculo(body.vehicle || {});
            if (!validacao.ok) {
                return res.status(400).json({
                    ok: false,
                    stage: 'validacao',
                    erros: validacao.erros,
                    avisos: validacao.avisos
                });
            }
            const vehicle = validacao.vehicle;

            const camposNorm = normalizarCampos(body.fields || {}, lim);
            if (camposNorm.erros.length) {
                return res.status(400).json({
                    ok: false,
                    stage: 'validacao',
                    erros: camposNorm.erros,
                    avisos: validacao.avisos
                });
            }

            const base = rodarPipeline({
                vehicle,
                fields: body.fields || {},
                limites: lim,
                mode: 'engine'
            });

            if (mode === 'engine') {
                return res.status(200).json(respostaBase(base, {
                    origem: 'motor-fisico',
                    modelo: 'Motor de cálculo determinístico',
                    vehicle,
                    avisos: validacao.avisos
                }));
            }

            const apiKey = (body.apiKeyOverride && String(body.apiKeyOverride).trim())
                || process.env.GEMINI_API_KEY
                || settings.geminiApiKey
                || '';

            if (!apiKey) {
                return res.status(200).json(respostaBase(base, {
                    origem: 'motor-fisico',
                    modelo: 'Motor de cálculo determinístico',
                    vehicle,
                    avisos: validacao.avisos,
                    avisoApi: 'Nenhuma GEMINI_API_KEY configurada: o pente fino do agente não rodou, o resultado é o do motor de cálculo.'
                }));
            }

            const modelo = settings.geminiModel || 'gemini-helium';

            try {
                const client = new GoogleGenAI({ apiKey });
                const ac = new AbortController();
                const timeoutId = setTimeout(() => ac.abort(), 25000);

                const interaction = await client.interactions.create({
                    model: modelo,
                    system_instruction: 'Você é um engenheiro de tunagem para Forza Horizon 6. Faça pente fino técnico no setup calculado pelo motor físico, respeitando rigorosamente os campos travados e as faixas mín/máx. Responda em português do Brasil.',
                    input: montarPromptAgente({ vehicle, base, instrucao: body.instrucao || '' }),
                    signal: ac.signal,
                    response_format: {
                        type: 'text',
                        mime_type: 'application/json',
                        schema: montarSchemaAgente(base)
                    }
                });
                clearTimeout(timeoutId);

                const parsed = JSON.parse(interaction.output_text || '{}');

                const final = rodarPipeline({
                    vehicle,
                    fields: body.fields || {},
                    limites: lim,
                    mode: 'agent',
                    agentValues: parsed.finalValues || {},
                    agentReasons: parsed.justificativas || {},
                    agentSummary: parsed.summary || ''
                });

                return res.status(200).json(respostaBase(final, {
                    origem: 'motor-fisico+agente',
                    modelo,
                    vehicle,
                    avisos: validacao.avisos,
                    agentValues: parsed.finalValues || {}
                }));
            } catch (erroAgente) {
                console.warn('Falha no agente revisor, mantendo resultado do motor:', erroAgente.message);
                return res.status(200).json(respostaBase(base, {
                    origem: 'motor-fisico-fallback',
                    modelo: 'Motor de cálculo determinístico',
                    vehicle,
                    avisos: validacao.avisos,
                    avisoApi: `Falha na chamada do agente (${erroAgente.message}). Resultado mantido do motor de cálculo.`
                }));
            }
        } catch (erro) {
            console.error('Erro no pipeline de tunagem:', erro);
            res.status(500).json({ ok: false, stage: 'erro', erro: 'Erro ao executar o pipeline de tunagem.' });
        }
    },

    demo: async (req, res) => {
        try {
            const settings = await lerSettingsBanco();
            const lim = normalizarLimites(settings);

            const vehicle = {
                nomeCarro: 'Demo AWD',
                classePI: 'S2 998',
                transmissao: 'AWD',
                posicaoMotor: 'Dianteiro',
                potencia: 720,
                torque: 900,
                peso: 1450,
                pesoDianteira: 55,
                velocidadeMaxima: 330,
                estiloPilotagem: 'Circuito e Rua',
                tipoPneu: 'Semi-Slick',
                marchas: 7,
                rpmLimite: 8500
            };

            const fields = {};
            CAMPOS.forEach(def => {
                fields[def.chave] = {
                    enabled: !(def.chave === 'aeroDianteira' || def.chave === 'aeroTraseira'),
                    currentValue: def.chave === 'aeroDianteira' ? 40 : (def.chave === 'aeroTraseira' ? 55 : undefined),
                    lockedReason: (def.chave === 'aeroDianteira' || def.chave === 'aeroTraseira')
                        ? 'Sem peça ajustável no modelo'
                        : undefined
                };
            });

            const resultado = rodarPipeline({ vehicle, fields, limites: lim, mode: 'engine' });

            res.status(200).json({
                ok: true,
                demo: true,
                vehicle,
                aeroTravado: {
                    aeroDianteira: resultado.finalValues.aeroDianteira,
                    aeroTraseira: resultado.finalValues.aeroTraseira
                },
                skippedFields: resultado.skippedFields,
                changelog: resultado.changelog.filter(c => c.source === 'locked'),
                totalCampos: resultado.changelog.length,
                totalAlterados: resultado.changelog.filter(c => c.source !== 'locked' && Math.abs(c.after - c.before) > 1e-9).length
            });
        } catch (erro) {
            console.error('Erro no demo do pipeline:', erro);
            res.status(500).json({ ok: false, erro: 'Erro ao rodar o demo do pipeline.' });
        }
    }
};

module.exports = pipelineController;
