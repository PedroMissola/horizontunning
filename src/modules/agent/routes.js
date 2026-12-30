'use strict';

const express = require('express');
const { GoogleGenAI } = require('@google/genai');
const { normalizarLimites } = require('../../shared/limites');
const { calcularSetupFisico } = require('../../services/motorTunagem');
const { CAMPOS } = require('../../services/motorTunagem/campos');
const { validarVeiculo, normalizarCampos, rodarPipeline } = require('../../services/motorTunagem/pipeline');
const {
    montarBlocoRevisao,
    instrucoesPenteFino,
    schemaRevisao,
    compararRevisao
} = require('../../services/motorTunagem/revisao');
const { agentLimiter } = require('../../shared/middleware/security');
const { requireAuth } = require('../../shared/middleware/requireAuth');
const { requireAdmin } = require('../../shared/middleware/requireAdmin');
const { validateBody, jsonSyntaxErrorHandler } = require('../../shared/validate');
const { logger } = require('../../shared/logger');
const { agentTunningSchema, agentPipelineSchema } = require('./schemas');

const router = express.Router();

const CAMPOS_PAINEL_TUNING = [
    'pneuDianteiro', 'pneuTraseiro',
    'camberDianteiro', 'camberTraseiro', 'toeDianteiro', 'toeTraseiro', 'casterDianteiro',
    'molaDianteira', 'molaTraseira', 'arbDianteira', 'arbTraseira', 'alturaDianteira', 'alturaTraseira',
    'retornoDianteiro', 'retornoTraseiro', 'compDianteira', 'compTraseira',
    'aeroDianteira', 'aeroTraseira',
    'freioBalanco', 'freioPressao'
];

const ESTILOS_PERSONALIDADE = {
    tecnico: 'Você é um Engenheiro Chefe de Pista e Telemetria Automotiva com rigor de F1/WEC. Use vocabulário técnico preciso, analise transferência de carga dinâmica, centro de rolagem e justificativas físicas rigorosas.',
    agressivo: 'Você é um Piloto Preparador de Rua e Arrancada agressivo. Priorize aceleração violenta, rotação rápida de traseira, turn-in afiado e resposta instantânea do motor.',
    balanceado: 'Você é um Engenheiro de Tunagem Forza Horizon e SimRacing. Priorize o equilíbrio absoluto entre grip mecânico/aerodinâmico, facilidade de pilotagem e velocidade máxima.',
    drift: 'Você é um Especialista em Drift de Competição. Priorize quebra progressiva de tração traseira, caster alto para auto-alinhamento e controle suave do acelerador.'
};

function clamp(v, lo, hi) {
    const num = parseFloat(v);
    if (Number.isNaN(num)) return lo;
    return Math.min(hi, Math.max(lo, num));
}

function roundTo(v, decimals = 1) {
    const f = Math.pow(10, decimals);
    return Math.round(v * f) / f;
}

function obterGeminiTimeoutMs() {
    const bruto = Number(process.env.GEMINI_TIMEOUT_MS || 25000);
    if (!Number.isFinite(bruto)) return 25000;
    return Math.min(60000, Math.max(5000, Math.round(bruto)));
}

function obterModeloGemini() {
    const raw = String(process.env.GEMINI_MODEL || '').trim();
    return raw || 'gemini-helium';
}

function sanitizarSetupComLimites(setupGerado, lim, fallbackFisico) {
    const g = { ...fallbackFisico, ...(setupGerado || {}) };
    return {
        pneuDianteiro: roundTo(clamp(g.pneuDianteiro, lim.pneuDiantMin, lim.pneuDiantMax), 2),
        pneuTraseiro: roundTo(clamp(g.pneuTraseiro, lim.pneuTrasMin, lim.pneuTrasMax), 2),
        camberDianteiro: roundTo(clamp(g.camberDianteiro, lim.camberDiantMin, lim.camberDiantMax), 1),
        camberTraseiro: roundTo(clamp(g.camberTraseiro, lim.camberTrasMin, lim.camberTrasMax), 1),
        toeDianteiro: roundTo(clamp(g.toeDianteiro, lim.toeDiantMin, lim.toeDiantMax), 2),
        toeTraseiro: roundTo(clamp(g.toeTraseiro, lim.toeTrasMin, lim.toeTrasMax), 2),
        casterDianteiro: roundTo(clamp(g.casterDianteiro, lim.casterMin, lim.casterMax), 1),
        arbDianteira: roundTo(clamp(g.arbDianteira, lim.arbDiantMin, lim.arbDiantMax), 1),
        arbTraseira: roundTo(clamp(g.arbTraseira, lim.arbTrasMin, lim.arbTrasMax), 1),
        molaDianteira: roundTo(clamp(g.molaDianteira, lim.molaDiantMin, lim.molaDiantMax), 1),
        molaTraseira: roundTo(clamp(g.molaTraseira, lim.molaTrasMin, lim.molaTrasMax), 1),
        alturaDianteira: roundTo(clamp(g.alturaDianteira, lim.alturaDiantMin, lim.alturaDiantMax), 1),
        alturaTraseira: roundTo(clamp(g.alturaTraseira, lim.alturaTrasMin, lim.alturaTrasMax), 1),
        retornoDianteiro: roundTo(clamp(g.retornoDianteiro, lim.retornoDiantMin, lim.retornoDiantMax), 1),
        retornoTraseiro: roundTo(clamp(g.retornoTraseiro, lim.retornoTrasMin, lim.retornoTrasMax), 1),
        compDianteira: roundTo(clamp(g.compDianteira, lim.compDiantMin, lim.compDiantMax), 1),
        compTraseira: roundTo(clamp(g.compTraseira, lim.compTrasMin, lim.compTrasMax), 1),
        aeroDianteira: roundTo(clamp(g.aeroDianteira, lim.aeroDiantMin, lim.aeroDiantMax), 1),
        aeroTraseira: roundTo(clamp(g.aeroTraseira, lim.aeroTrasMin, lim.aeroTrasMax), 1),
        freioBalanco: roundTo(clamp(g.freioBalanco, lim.freioBalancoMin, lim.freioBalancoMax), 1),
        freioPressao: roundTo(clamp(g.freioPressao, lim.freioPressaoMin, lim.freioPressaoMax), 1),
        diffDiantAcel: roundTo(clamp(g.diffDiantAcel, 0, 100), 1),
        diffDiantDesac: roundTo(clamp(g.diffDiantDesac, 0, 100), 1),
        diffTrasAcel: roundTo(clamp(g.diffTrasAcel, 0, 100), 1),
        diffTrasDesac: roundTo(clamp(g.diffTrasDesac, 0, 100), 1),
        diffCentro: roundTo(clamp(g.diffCentro, 0, 100), 1)
    };
}

function gerarRelatorioEngenhariaLocal(fichaCarro, lim, setup) {
    const potStr = `${fichaCarro.potencia || 955} ${fichaCarro.unidadePotencia || 'kW'}`;
    const torqStr = `${fichaCarro.torque || 1069} ${fichaCarro.unidadeTorque || 'Nm'}`;
    const estilo = fichaCarro.estiloPilotagem || 'Circuito e Rua';
    const urbano = fichaCarro.usoUrbano ? 'Sim (Ruas da Cidade)' : 'Pista Fechada';

    return {
        modelo: 'Agente Engenheiro de Telemetria (Física + Limites Reais)',
        nomeSugerido: `${fichaCarro.nomeCarro || 'Supercar AWD'} - ${estilo}`,
        resumoGeral: `Configuração otimizada para ${potStr} e ${torqStr} (${fichaCarro.transmissao || 'AWD'}, ${fichaCarro.pesoDianteira || 55}% peso dianteiro, vel. máx ${fichaCarro.velocidadeMaxima || 394} km/h). Calibrado para ${estilo} (Uso urbano: ${urbano}), respeitando rigorosamente os limites mínimos e máximos das peças do veículo.`,
        explicacaoPorModulo: {
            pneusAlinhamento: `Pressão em ${setup.pneuDianteiro}/${setup.pneuTraseiro} Bar. Cambagem de ${setup.camberDianteiro}°/${setup.camberTraseiro}°, toe ${setup.toeDianteiro}°/${setup.toeTraseiro}° e caster ${setup.casterDianteiro}°.`,
            suspensaoArb: `Molas ${setup.molaDianteira}/${setup.molaTraseira} (faixas ${lim.molaDiantMin}-${lim.molaDiantMax} e ${lim.molaTrasMin}-${lim.molaTrasMax}). ARBs ${setup.arbDianteira}/${setup.arbTraseira} e alturas ${setup.alturaDianteira}/${setup.alturaTraseira} cm.`,
            amortecedores: `Retorno em ${setup.retornoDianteiro}/${setup.retornoTraseiro} e compressão em ${setup.compDianteira}/${setup.compTraseira}.`,
            aerodinamica: `Asa dianteira em ${setup.aeroDianteira} (${lim.aeroDiantMin}-${lim.aeroDiantMax}) e traseira em ${setup.aeroTraseira} (${lim.aeroTrasMin}-${lim.aeroTrasMax}).`,
            freiosDiferencial: `Balanço de freio ${setup.freioBalanco}% com pressão ${setup.freioPressao}%. Diferencial central ${setup.diffCentro}% (acel ${setup.diffDiantAcel}%/${setup.diffTrasAcel}%).`
        },
        setup
    };
}

function montarPromptAgentePipeline({ vehicle, base, instrucao }) {
    const linhas = CAMPOS.map((def) => {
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
5. summary: 2 a 4 frases com o resumo executivo e os trade-offs.
6. Responda em português do Brasil, apenas no JSON do schema.`;
}

function montarSchemaAgentePipeline(base) {
    const propsFinal = {};
    const propsJust = {};
    const obrigatorios = [];

    CAMPOS.forEach((def) => {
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

// RBAC obrigatório: apenas role === 'admin' acessa o agente Gemini
router.use(agentLimiter);
router.use(requireAuth);
router.use(requireAdmin);
router.use(express.json({ limit: '1mb' }));
router.use(jsonSyntaxErrorHandler);

router.post('/tunning', validateBody(agentTunningSchema), async (req, res) => {
    try {
        const {
            fichaCarro,
            limites,
            instrucaoUsuario,
            modo,
            agentStyle,
            agentPriority,
            agentTemperature
        } = req.validatedBody;

        const camposDesativados = new Set(
            (Array.isArray(fichaCarro.camposDesativados) ? fichaCarro.camposDesativados : [])
                .filter((c) => CAMPOS_PAINEL_TUNING.includes(c))
        );

        const lim = normalizarLimites(limites);
        const resultadoFisico = calcularSetupFisico(fichaCarro, lim, instrucaoUsuario);
        const baseCalculada = resultadoFisico.setup;

        // Somente process.env.GEMINI_API_KEY (nunca banco, nunca body)
        const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
        if (!apiKey) {
            return res.status(200).json({
                ok: true,
                origem: 'motor-fisico-ia',
                avisoApi: 'GEMINI_API_KEY ausente no ambiente do servidor. Retornado setup determinístico local.',
                ...gerarRelatorioEngenhariaLocal(fichaCarro, lim, baseCalculada),
                setupBase: baseCalculada,
                revisao: null,
                diagnostico: resultadoFisico.diagnostico,
                memoriaCalculo: resultadoFisico.formulas
            });
        }

        const modeloEscolhido = obterModeloGemini();
        const timeoutMs = obterGeminiTimeoutMs();
        const systemInstruction = (ESTILOS_PERSONALIDADE[agentStyle] || ESTILOS_PERSONALIDADE.tecnico)
            + '\n\nRetorne sempre valores numéricos precisos dentro dos limites mínimos e máximos informados e justificativas técnicas detalhadas em português.';

        const promptEngenheiro = `
Configuração de Tunagem Solicitada:
- Perfil do Agente: ${agentStyle.toUpperCase()} | Prioridade: ${agentPriority.toUpperCase()} | Criatividade: ${agentTemperature}
- Nome/Modelo: ${fichaCarro.nomeCarro || 'Veículo Customizado'}
- Potência: ${resultadoFisico.diagnostico.potenciaKw} kW | Torque: ${resultadoFisico.diagnostico.torqueNm} Nm
- Peso Total: ${fichaCarro.peso || 1449} kg (${fichaCarro.pesoDianteira || 55}% Dianteira)
- Tração: ${fichaCarro.transmissao || 'AWD'} (${fichaCarro.posicaoMotor || 'Dianteiro'})
- Velocidade Máxima: ${fichaCarro.velocidadeMaxima || 394} km/h
- Composto de Pneu: ${fichaCarro.tipoPneu || 'Semi-Slick'} | Estilo: ${fichaCarro.estiloPilotagem || 'Circuito e Rua'}
- Campos DESATIVADOS (não altere): ${camposDesativados.size ? [...camposDesativados].join(', ') : 'nenhum'}
- Observações adicionais: ${instrucaoUsuario || 'nenhuma'}

${modo === 'agente'
        ? 'CALCULE O SETUP COMPLETO DO ZERO dentro dos limites físicos.'
        : `=== SETUP BASE DO MOTOR FÍSICO ===\n${montarBlocoRevisao(baseCalculada, resultadoFisico.formulas)}\n\n${instrucoesPenteFino()}`}

=== DIAGNÓSTICO FÍSICO ===
${JSON.stringify(resultadoFisico.diagnostico)}
`;

        const client = new GoogleGenAI({ apiKey });
        const ac = new AbortController();
        const timeoutId = setTimeout(() => ac.abort(), timeoutMs);

        try {
            const interaction = await client.interactions.create({
                model: modeloEscolhido,
                system_instruction: systemInstruction,
                input: promptEngenheiro,
                signal: ac.signal,
                response_format: {
                    type: 'text',
                    mime_type: 'application/json',
                    schema: {
                        type: 'object',
                        properties: {
                            nomeSugerido: { type: 'string' },
                            resumoGeral: { type: 'string' },
                            explicacaoPorModulo: {
                                type: 'object',
                                properties: {
                                    pneusAlinhamento: { type: 'string' },
                                    suspensaoArb: { type: 'string' },
                                    amortecedores: { type: 'string' },
                                    aerodinamica: { type: 'string' },
                                    freiosDiferencial: { type: 'string' }
                                },
                                required: ['pneusAlinhamento', 'suspensaoArb', 'amortecedores', 'aerodinamica', 'freiosDiferencial']
                            },
                            setup: {
                                type: 'object',
                                properties: Object.fromEntries(
                                    Object.keys(baseCalculada).map((k) => [k, { type: 'number' }])
                                ),
                                required: Object.keys(baseCalculada)
                            },
                            revisao: schemaRevisao()
                        },
                        required: ['nomeSugerido', 'resumoGeral', 'explicacaoPorModulo', 'setup', 'revisao']
                    }
                }
            });

            const parsed = JSON.parse(interaction.output_text || '{}');
            const setupFinal = sanitizarSetupComLimites(parsed.setup, lim, baseCalculada);
            camposDesativados.forEach((campo) => {
                const atual = parseFloat(fichaCarro[campo]);
                if (!Number.isNaN(atual) && setupFinal[campo] !== undefined) setupFinal[campo] = atual;
            });

            const revisao = compararRevisao({
                setupBase: baseCalculada,
                setupRevisado: setupFinal,
                setupBruto: parsed.setup,
                revisaoAgente: parsed.revisao
            });

            return res.status(200).json({
                ok: true,
                origem: modo === 'agente' ? 'agente' : 'motor-fisico+agente',
                modelo: modeloEscolhido,
                nomeSugerido: parsed.nomeSugerido || `Setup Gemini - ${fichaCarro.estiloPilotagem || 'Circuito e Rua'}`,
                resumoGeral: parsed.resumoGeral,
                explicacaoPorModulo: parsed.explicacaoPorModulo,
                setupBase: baseCalculada,
                setup: setupFinal,
                revisao,
                diagnostico: resultadoFisico.diagnostico,
                memoriaCalculo: resultadoFisico.formulas
            });
        } catch (erroGemini) {
            logger.warn({ component: 'agent', err: erroGemini.message }, 'gemini_tunning_fallback');
            return res.status(200).json({
                ok: true,
                origem: 'motor-fisico-fallback',
                avisoApi: 'Falha ao consultar o modelo Gemini. Aplicado resultado determinístico local.',
                ...gerarRelatorioEngenhariaLocal(fichaCarro, lim, baseCalculada),
                setupBase: baseCalculada,
                revisao: null,
                diagnostico: resultadoFisico.diagnostico,
                memoriaCalculo: resultadoFisico.formulas
            });
        } finally {
            clearTimeout(timeoutId);
        }
    } catch (erro) {
        logger.error({ component: 'agent', err: erro.message }, 'agent_tunning_failed');
        return res.status(500).json({ ok: false, code: 'AGENT_ERROR', message: 'Erro ao executar o agente de tunagem.' });
    }
});

router.post('/pipeline', validateBody(agentPipelineSchema), async (req, res) => {
    try {
        const { vehicle: rawVehicle, fields, limites, instrucao } = req.validatedBody;
        const lim = normalizarLimites(limites);

        const validacao = validarVeiculo(rawVehicle);
        if (!validacao.ok) {
            return res.status(422).json({
                ok: false,
                code: 'VALIDATION_ERROR',
                stage: 'validacao',
                erros: validacao.erros,
                avisos: validacao.avisos
            });
        }

        const camposNorm = normalizarCampos(fields, lim);
        if (camposNorm.erros.length) {
            return res.status(422).json({
                ok: false,
                code: 'VALIDATION_ERROR',
                stage: 'validacao',
                erros: camposNorm.erros,
                avisos: validacao.avisos
            });
        }

        const base = rodarPipeline({
            vehicle: validacao.vehicle,
            fields,
            limites: lim,
            mode: 'engine'
        });

        const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
        if (!apiKey) {
            return res.status(200).json({
                ok: true,
                stage: base.stage,
                origem: 'motor-fisico',
                modelo: 'Motor de cálculo determinístico',
                avisoApi: 'GEMINI_API_KEY ausente no ambiente do servidor: pente fino do agente não executado.',
                finalValues: base.finalValues,
                engineValues: base.engineValues,
                agentValues: null,
                changelog: base.changelog,
                summary: base.summary,
                skippedFields: base.skippedFields,
                warnings: base.warnings,
                diagnostico: base.diagnostico,
                formulas: base.formulas,
                campos: base.campos,
                vehicle: validacao.vehicle,
                avisos: validacao.avisos
            });
        }

        const modelo = obterModeloGemini();
        const timeoutMs = obterGeminiTimeoutMs();
        const client = new GoogleGenAI({ apiKey });
        const ac = new AbortController();
        const timeoutId = setTimeout(() => ac.abort(), timeoutMs);

        try {
            const interaction = await client.interactions.create({
                model: modelo,
                system_instruction: 'Você é um engenheiro de tunagem para Forza Horizon 6. Faça pente fino técnico respeitando campos travados e faixas mín/máx. Responda em português do Brasil.',
                input: montarPromptAgentePipeline({ vehicle: validacao.vehicle, base, instrucao }),
                signal: ac.signal,
                response_format: {
                    type: 'text',
                    mime_type: 'application/json',
                    schema: montarSchemaAgentePipeline(base)
                }
            });

            const parsed = JSON.parse(interaction.output_text || '{}');
            const final = rodarPipeline({
                vehicle: validacao.vehicle,
                fields,
                limites: lim,
                mode: 'agent',
                agentValues: parsed.finalValues || {},
                agentReasons: parsed.justificativas || {},
                agentSummary: parsed.summary || ''
            });

            return res.status(200).json({
                ok: true,
                stage: final.stage,
                origem: 'motor-fisico+agente',
                modelo,
                finalValues: final.finalValues,
                engineValues: final.engineValues,
                agentValues: parsed.finalValues || {},
                changelog: final.changelog,
                summary: final.summary,
                skippedFields: final.skippedFields,
                warnings: final.warnings,
                diagnostico: final.diagnostico,
                formulas: final.formulas,
                campos: final.campos,
                vehicle: validacao.vehicle,
                avisos: validacao.avisos
            });
        } catch (erroAgente) {
            logger.warn({ component: 'agent', err: erroAgente.message }, 'gemini_pipeline_fallback');
            return res.status(200).json({
                ok: true,
                stage: base.stage,
                origem: 'motor-fisico-fallback',
                modelo: 'Motor de cálculo determinístico',
                avisoApi: 'Falha na chamada ao agente Gemini. Resultado mantido do motor determinístico.',
                finalValues: base.finalValues,
                engineValues: base.engineValues,
                agentValues: null,
                changelog: base.changelog,
                summary: base.summary,
                skippedFields: base.skippedFields,
                warnings: base.warnings,
                diagnostico: base.diagnostico,
                formulas: base.formulas,
                campos: base.campos,
                vehicle: validacao.vehicle,
                avisos: validacao.avisos
            });
        } finally {
            clearTimeout(timeoutId);
        }
    } catch (erro) {
        logger.error({ component: 'agent', err: erro.message }, 'agent_pipeline_failed');
        return res.status(500).json({ ok: false, code: 'AGENT_ERROR', message: 'Erro ao executar o pipeline do agente.' });
    }
});

module.exports = router;
