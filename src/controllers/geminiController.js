const { GoogleGenAI } = require('@google/genai');
const { DEFAULT_LIMITS } = require('../database/db');
const { lerSettingsBanco } = require('./settingsController');
const { normalizarLimites } = require('./carController');
const { calcularSetupFisico } = require('../services/motorTunagem');
const { montarBlocoRevisao, instrucoesPenteFino, schemaRevisao, compararRevisao } = require('../services/motorTunagem/revisao');

// Campos do painel manual que o usuário pode desativar no cálculo
const CAMPOS_PAINEL_TUNING = [
    'pneuDianteiro', 'pneuTraseiro',
    'camberDianteiro', 'camberTraseiro', 'toeDianteiro', 'toeTraseiro', 'casterDianteiro',
    'molaDianteira', 'molaTraseira', 'arbDianteira', 'arbTraseira', 'alturaDianteira', 'alturaTraseira',
    'retornoDianteiro', 'retornoTraseiro', 'compDianteira', 'compTraseira',
    'aeroDianteira', 'aeroTraseira',
    'freioBalanco', 'freioPressao'
];

function clamp(v, lo, hi) {
    const num = parseFloat(v);
    if (isNaN(num)) return lo;
    return Math.min(hi, Math.max(lo, num));
}

function roundTo(v, decimals = 1) {
    const f = Math.pow(10, decimals);
    return Math.round(v * f) / f;
}

/**
 * Referência física calculada pelo motor de dinâmica veicular (src/services/motorTunagem.js).
 * Mantida como wrapper para compatibilidade com o restante do controller.
 */
function calcularReferenciaFisica(setupAtual, limitesRaw, instrucaoExtra = '') {
    return calcularSetupFisico(setupAtual, limitesRaw, instrucaoExtra).setup;
}

function sanitizarSetupComLimites(setupGerado, limitesRaw, fallbackFisico) {
    const lim = normalizarLimites(limitesRaw || DEFAULT_LIMITS);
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

const geminiController = {
    gerarSetupIdeal: async (req, res) => {
        try {
            const { fichaCarro = {}, limites = {}, instrucaoUsuario = '', apiKeyOverride = '', modo = 'combinado' } = req.body || {};
            const modoCalculo = ['automatico', 'agente', 'combinado'].includes(modo) ? modo : 'combinado';
            const camposDesativados = new Set(
                (Array.isArray(fichaCarro.camposDesativados) ? fichaCarro.camposDesativados : [])
                    .filter(c => CAMPOS_PAINEL_TUNING.includes(c))
            );
            const settings = await lerSettingsBanco();
            const lim = normalizarLimites({ ...settings, ...limites });
            const resultadoFisico = calcularSetupFisico(fichaCarro, lim, instrucaoUsuario);
            const baseCalculada = resultadoFisico.setup;

            // Modo "Cálculo Automático": apenas o motor físico local, sem chamar o agente.
            if (modoCalculo === 'automatico') {
                return res.status(200).json({
                    origem: 'motor-fisico',
                    modelo: 'Cálculo Automático (Motor Físico)',
                    ...gerarRelatorioEngenhariaLocal(fichaCarro, lim, baseCalculada),
                    setupBase: baseCalculada,
                    revisao: null,
                    diagnostico: resultadoFisico.diagnostico,
                    memoriaCalculo: resultadoFisico.formulas
                });
            }

            const apiKey = (apiKeyOverride && String(apiKeyOverride).trim())
                || process.env.GEMINI_API_KEY
                || settings.geminiApiKey
                || '';

            const modeloEscolhido = settings.geminiModel || 'gemini-helium';

            const agentTemp = settings.agentTemperature !== undefined ? Number(settings.agentTemperature) : 0.4;
            const agentStyle = settings.agentStyle || 'tecnico';
            const agentPriority = settings.agentPriority || 'equilibrio';
            const customPrompt = settings.agentCustomPrompt || '';

            const estilosPersonalidade = {
                tecnico: 'Você é um Engenheiro Chefe de Pista e Telemetria Automotiva com rigor de F1/WEC. Use vocabulário técnico preciso, analise transferência de carga dinâmica, centro de rolagem e justificativas físicas rigorosas.',
                agressivo: 'Você é um Piloto Preparador de Rua e Arrancada agressivo. Priorize aceleração violenta, rotação rápida de traseira, turn-in afiado e resposta instantânea do motor.',
                balanceado: 'Você é um Engenheiro de Tunagem Forza Horizon e SimRacing. Priorize o equilíbrio absoluto entre grip mecânico/aerodinâmico, facilidade de pilotagem e velocidade máxima.',
                drift: 'Você é um Especialista em Drift de Competição. Priorize quebra progressiva de tração traseira, caster alto para auto-alinhamento e controle suave do acelerador.'
            };

            const systemInstruction = (estilosPersonalidade[agentStyle] || estilosPersonalidade.tecnico)
                + (customPrompt ? `\n\nDiretrizes personalizadas do usuário:\n${customPrompt}` : '')
                + '\n\nRetorne sempre valores numéricos precisos dentro dos limites mínimos e máximos informados e justificativas técnicas detalhadas em português.';

            // Caso o usuário tenha chave da API do Gemini configurada, invoca o Agente Gemini via Interactions API (@google/genai)
            if (apiKey) {
                try {
                    const client = new GoogleGenAI({ apiKey });

                    const ac = new AbortController();
                    const timeoutId = setTimeout(() => ac.abort(), 25000);

                    const potStr = `${fichaCarro.potencia || 955} ${fichaCarro.unidadePotencia || 'kW'}`;
                    const torqStr = `${fichaCarro.torque || 1069} ${fichaCarro.unidadeTorque || 'Nm'}`;

                    const promptEngenheiro = `
Configuração de Tunagem Solicitada:
- Perfil do Agente: ${agentStyle.toUpperCase()} | Prioridade: ${agentPriority.toUpperCase()} | Criatividade: ${agentTemp}
- Nome/Modelo: ${fichaCarro.nomeCarro || 'Veículo Customizado'}
- Potência: ${potStr} (${resultadoFisico.diagnostico.potenciaKw} kW no cálculo)
- Torque: ${torqStr} (${resultadoFisico.diagnostico.torqueNm} Nm no cálculo)
- Peso Total: ${fichaCarro.peso || 1449} kg (${fichaCarro.pesoDianteira || 55}% Dianteira)
- Cilindrada: ${fichaCarro.cilindrada || 5.40} L (${resultadoFisico.diagnostico.potenciaEspecificaKwL} kW/L, fator de cilindrada ${resultadoFisico.diagnostico.fatorCilindrada}) | Tração: ${fichaCarro.transmissao || 'AWD'} (${fichaCarro.posicaoMotor || 'Dianteiro'})
- Velocidade Máxima: ${fichaCarro.velocidadeMaxima || 394} km/h
- Aceleração 0-97 km/h: ${fichaCarro.acel0a97 || 1.750} s | 0-161 km/h: ${fichaCarro.acel0a161 || 3.567} s (${resultadoFisico.diagnostico.gLongitudinalLancamento} g de lançamento, transferência ${resultadoFisico.diagnostico.transferenciaLancamentoPct}%, entrega real ${resultadoFisico.diagnostico.fatorEntregaReal})
- Composto de Pneu: ${fichaCarro.tipoPneu || 'Semi-Slick'}
- Tipo de Corrida / Objetivo: ${fichaCarro.estiloPilotagem || 'Circuito e Rua'}
- Usado nas ruas da cidade (asfalto irregular/ondulações): ${fichaCarro.usoUrbano ? 'SIM' : 'NÃO'}
- Observações adicionais do piloto: ${instrucaoUsuario || 'Equilibrar máxima tração, entrada de curva agressiva sem subesterço e estabilidade nas ondulações das ruas da cidade em alta velocidade.'}
- Campos do painel manual DESATIVADOS pelo usuário (NÃO altere, NÃO comente e mantenha exatamente o valor atual): ${camposDesativados.size ? [...camposDesativados].join(', ') : 'nenhum'}

=== LIMITES FÍSICOS DAS PEÇAS DO CARRO (RESPEITE RIGOROSAMENTE) ===
- Pressão Pneus (Bar): Dianteiro [${lim.pneuDiantMin} a ${lim.pneuDiantMax}] | Traseiro [${lim.pneuTrasMin} a ${lim.pneuTrasMax}]
- Cambagem (°): Dianteira [${lim.camberDiantMin} a ${lim.camberDiantMax}] | Traseira [${lim.camberTrasMin} a ${lim.camberTrasMax}]
- Convergência / Toe (°): Dianteira [${lim.toeDiantMin} a ${lim.toeDiantMax}] | Traseira [${lim.toeTrasMin} a ${lim.toeTrasMax}]
- Caster Dianteiro (°): [${lim.casterMin} a ${lim.casterMax}]
- Barras Estabilizadoras (ARB): Dianteira [${lim.arbDiantMin} a ${lim.arbDiantMax}] | Traseira [${lim.arbTrasMin} a ${lim.arbTrasMax}]
- Molas: Dianteira [${lim.molaDiantMin} a ${lim.molaDiantMax}] | Traseira [${lim.molaTrasMin} a ${lim.molaTrasMax}]
- Altura do Carro (cm): Dianteira [${lim.alturaDiantMin} a ${lim.alturaDiantMax}] | Traseira [${lim.alturaTrasMin} a ${lim.alturaTrasMax}]
- Amortecimento Retorno: Dianteiro [${lim.retornoDiantMin} a ${lim.retornoDiantMax}] | Traseiro [${lim.retornoTrasMin} a ${lim.retornoTrasMax}]
- Amortecimento Compressão: Dianteiro [${lim.compDiantMin} a ${lim.compDiantMax}] | Traseiro [${lim.compTrasMin} a ${lim.compTrasMax}]
- Aerodinâmica: Dianteira [${lim.aeroDiantMin} a ${lim.aeroDiantMax}] | Traseira [${lim.aeroTrasMin} a ${lim.aeroTrasMax}]
- Freios (%): Balanço Dianteiro [${lim.freioBalancoMin} a ${lim.freioBalancoMax}] | Pressão [${lim.freioPressaoMin} a ${lim.freioPressaoMax}]
- Diferencial (%): [0 a 100]

${modoCalculo === 'agente'
    ? `=== SUA TAREFA: CALCULE O SETUP COMPLETO DO ZERO ===
Você é responsável por todos os campos do setup. Calcule cada valor a partir da ficha técnica, dos limites e do catálogo acima, sem depender de um cálculo prévio. Justifique tecnicamente cada escolha.`
    : `=== SETUP JÁ CALCULADO PELO MOTOR FÍSICO LOCAL (BASE A REVISAR) ===
${montarBlocoRevisao(baseCalculada, resultadoFisico.formulas)}

=== MEMÓRIA DE CÁLCULO DO MOTOR (fórmula e números de cada campo) ===
${JSON.stringify(resultadoFisico.formulas)}

=== SUA TAREFA: PENTE FINO SOBRE O SETUP ACIMA ===
${instrucoesPenteFino()}`}

=== DIAGNÓSTICO FÍSICO CALCULADO ===
${JSON.stringify(resultadoFisico.diagnostico)}

=== CATÁLOGO FORZA HORIZON 6 (forza.net/fh6engines) ===
${JSON.stringify({
    carroNoCatalogo: resultadoFisico.diagnostico.carroCatalogo,
    pi: resultadoFisico.diagnostico.piCatalogo,
    classePI: resultadoFisico.diagnostico.classePI,
    tipo: resultadoFisico.diagnostico.tipoCarroCatalogo,
    motorEstoque: resultadoFisico.diagnostico.motorEstoque,
    motorEstoqueAspiracao: resultadoFisico.diagnostico.motorEstoqueAspiracao,
    potenciaEstoqueKw: resultadoFisico.diagnostico.potenciaEstoqueKw,
    torqueEstoqueNm: resultadoFisico.diagnostico.torqueEstoqueNm,
    fatorPotenciaSobreEstoque: resultadoFisico.diagnostico.fatorPotenciaSobreEstoque,
    swapSugerido: resultadoFisico.diagnostico.swapSugerido
})}

Use o catálogo acima para citar a classe PI e o motor de origem do carro na justificativa. Se o carro não estiver no catálogo, diga isso e siga com os dados da ficha.
`;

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
                                        properties: {
                                            pneuDianteiro: { type: 'number' },
                                            pneuTraseiro: { type: 'number' },
                                            camberDianteiro: { type: 'number' },
                                            camberTraseiro: { type: 'number' },
                                            toeDianteiro: { type: 'number' },
                                            toeTraseiro: { type: 'number' },
                                            casterDianteiro: { type: 'number' },
                                            arbDianteira: { type: 'number' },
                                            arbTraseira: { type: 'number' },
                                            molaDianteira: { type: 'number' },
                                            molaTraseira: { type: 'number' },
                                            alturaDianteira: { type: 'number' },
                                            alturaTraseira: { type: 'number' },
                                            retornoDianteiro: { type: 'number' },
                                            retornoTraseiro: { type: 'number' },
                                            compDianteira: { type: 'number' },
                                            compTraseira: { type: 'number' },
                                            aeroDianteira: { type: 'number' },
                                            aeroTraseira: { type: 'number' },
                                            freioBalanco: { type: 'number' },
                                            freioPressao: { type: 'number' },
                                            diffDiantAcel: { type: 'number' },
                                            diffDiantDesac: { type: 'number' },
                                            diffTrasAcel: { type: 'number' },
                                            diffTrasDesac: { type: 'number' },
                                            diffCentro: { type: 'number' }
                                        },
                                        required: [
                                            'pneuDianteiro', 'pneuTraseiro', 'camberDianteiro', 'camberTraseiro',
                                            'toeDianteiro', 'toeTraseiro', 'casterDianteiro', 'arbDianteira', 'arbTraseira',
                                            'molaDianteira', 'molaTraseira', 'alturaDianteira', 'alturaTraseira',
                                            'retornoDianteiro', 'retornoTraseiro', 'compDianteira', 'compTraseira',
                                            'aeroDianteira', 'aeroTraseira', 'freioBalanco', 'freioPressao',
                                            'diffDiantAcel', 'diffDiantDesac', 'diffTrasAcel', 'diffTrasDesac', 'diffCentro'
                                        ]
                                    },
                                    revisao: schemaRevisao()
                                },
                                required: ['nomeSugerido', 'resumoGeral', 'explicacaoPorModulo', 'setup', 'revisao']
                            }
                        }
                    });
                    clearTimeout(timeoutId);

                    const parsed = JSON.parse(interaction.output_text);
                    const setupFinal = sanitizarSetupComLimites(parsed.setup, lim, baseCalculada);
                    camposDesativados.forEach(campo => {
                        const atual = parseFloat(fichaCarro[campo]);
                        if (!isNaN(atual) && setupFinal[campo] !== undefined) setupFinal[campo] = atual;
                    });
                    const revisao = compararRevisao({
                        setupBase: baseCalculada,
                        setupRevisado: setupFinal,
                        setupBruto: parsed.setup,
                        revisaoAgente: parsed.revisao
                    });
                    if (revisao && Array.isArray(revisao.alteracoes) && camposDesativados.size) {
                        revisao.alteracoes = revisao.alteracoes.filter(a => !camposDesativados.has(a.campo));
                        revisao.totalAlterados = revisao.alteracoes.filter(a => a.alterado).length;
                        revisao.totalCampos = revisao.alteracoes.length;
                        revisao.totalLimitados = revisao.alteracoes.filter(a => a.limitado).length;
                    }

                    return res.status(200).json({
                        origem: modoCalculo === 'agente' ? 'agente' : 'motor-fisico+agente',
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
                    console.warn('Aviso ao chamar Gemini API (usando otimizador físico integrado):', erroGemini.message);
                    // Continua para o retorno com diagnóstico detalhado abaixo anexando o aviso
                    return res.status(200).json({
                        origem: 'motor-fisico-fallback',
                        avisoApi: `Falha na chave/conexão Gemini (${erroGemini.message}). Aplicado cálculo ótimo do Engenheiro Físico integrado.`,
                        ...gerarRelatorioEngenhariaLocal(fichaCarro, lim, baseCalculada),
                        setupBase: baseCalculada,
                        revisao: null,
                        diagnostico: resultadoFisico.diagnostico,
                        memoriaCalculo: resultadoFisico.formulas
                    });
                }
            }

            // Retorno quando nenhuma GEMINI_API_KEY foi configurada ainda (funciona 100% instantaneamente com explicação técnica completa)
            return res.status(200).json({
                origem: 'motor-fisico-ia',
                avisoApi: modoCalculo === 'agente'
                    ? 'O Cálculo do Agente precisa de uma GEMINI_API_KEY configurada nas Configurações. Abaixo está o setup calculado pelo motor físico local.'
                    : 'Configure sua GEMINI_API_KEY nas Configurações (ou no modal) para usar o modelo Gemini Helium em nuvem. Abaixo está o setup ótimo calculado pelo Agente Físico para os limites exatos do seu carro.',
                ...gerarRelatorioEngenhariaLocal(fichaCarro, lim, baseCalculada),
                setupBase: baseCalculada,
                revisao: null,
                diagnostico: resultadoFisico.diagnostico,
                memoriaCalculo: resultadoFisico.formulas
            });
        } catch (erro) {
            console.error('Erro no Agente de Tunagem:', erro);
            res.status(500).json({ erro: 'Erro ao gerar configuração de tunagem.' });
        }
    }
};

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
            pneusAlinhamento: `Pressão em ${setup.pneuDianteiro}/${setup.pneuTraseiro} Bar evita superaquecimento a ${fichaCarro.velocidadeMaxima || 394} km/h. Cambagem de ${setup.camberDianteiro}°/${setup.camberTraseiro}° maximiza a área de contato lateral, enquanto o toe dianteiro (+${setup.toeDianteiro}°) e traseiro (+${setup.toeTraseiro}°) com caster em ${setup.casterDianteiro}° garantem estabilidade direcional em retas de alta velocidade e respostas rápidas de direção.`,
            suspensaoArb: `Molas calibradas em ${setup.molaDianteira} (Diant, faixa ${lim.molaDiantMin}-${lim.molaDiantMax}) e ${setup.molaTraseira} (Tras, faixa ${lim.molaTrasMin}-${lim.molaTrasMax}) sustentam o peso de ${fichaCarro.peso || 1449} kg e o downforce sem dar fim de curso nas ondulações das ruas da cidade. As Barras Estabilizadoras (${setup.arbDianteira} Diant / ${setup.arbTraseira} Tras) rotacionam o chassi neutralizando o subesterço dos ${fichaCarro.pesoDianteira || 55}% de peso frontal. Alturas em ${setup.alturaDianteira} cm (Diant) e ${setup.alturaTraseira} cm (Tras) mantêm curso seguro para zebras e asfalto urbano.`,
            amortecedores: `Retorno em ${setup.retornoDianteiro}/${setup.retornoTraseiro} controla a oscilação da carroceria nas transições rápidas, enquanto a Compressão mais macia (${setup.compDianteira}/${setup.compTraseira}, razão ~0.56) absorve desníveis, tampas de bueiro e ondulações urbanas sem perder contato do pneu com o asfalto.`,
            aerodinamica: `Asa dianteira em ${setup.aeroDianteira} (limite ${lim.aeroDiantMin}-${lim.aeroDiantMax}) crava a frente nas entradas de curva, e asa traseira em ${setup.aeroTraseira} (limite ${lim.aeroTrasMin}-${lim.aeroTrasMax}) assegura estabilidade em curvas de alta velocidade mantendo fôlego para atingir ${fichaCarro.velocidadeMaxima || 394} km/h.`,
            freiosDiferencial: `Balanço de freio em ${setup.freioBalanco}% com ${setup.freioPressao}% de pressão compensa a transferência dinâmica de carga sem travar rodas. No diferencial AWD, ${setup.diffCentro}% de torque vai para a traseira (Acel Diant ${setup.diffDiantAcel}% / Tras ${setup.diffTrasAcel}%), permitindo tracionar os ${torqStr} (0-97 km/h em ${fichaCarro.acel0a97 || 1.75}s) saindo de curva com empuxo traseiro controlado.`
        },
        setup
    };
}

module.exports = geminiController;
