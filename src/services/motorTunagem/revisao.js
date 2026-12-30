/**
 * Revisão (pente fino) do setup calculado pelo motor físico.
 *
 * Fluxo completo da tunagem:
 *   1. o motor físico calcula o setup base (calcularSetupFisico);
 *   2. este módulo monta o bloco de revisão enviado ao agente, com os
 *      valores já calculados e a memória de cálculo de cada campo;
 *   3. o agente devolve os valores revisados e a justificativa por campo;
 *   4. compararRevisao() gera o diff entre base e revisado para a API/tela.
 */

const { roundTo } = require('./util');

const CAMPOS = [
    { chave: 'pneuDianteiro', rotulo: 'Pressão pneu dianteiro', unidade: 'Bar', dec: 2 },
    { chave: 'pneuTraseiro', rotulo: 'Pressão pneu traseiro', unidade: 'Bar', dec: 2 },
    { chave: 'camberDianteiro', rotulo: 'Cambagem dianteira', unidade: '°', dec: 1 },
    { chave: 'camberTraseiro', rotulo: 'Cambagem traseira', unidade: '°', dec: 1 },
    { chave: 'toeDianteiro', rotulo: 'Convergência dianteira', unidade: '°', dec: 2 },
    { chave: 'toeTraseiro', rotulo: 'Convergência traseira', unidade: '°', dec: 2 },
    { chave: 'casterDianteiro', rotulo: 'Caster dianteiro', unidade: '°', dec: 1 },
    { chave: 'arbDianteira', rotulo: 'Barra estabilizadora dianteira', unidade: 'escala', dec: 1 },
    { chave: 'arbTraseira', rotulo: 'Barra estabilizadora traseira', unidade: 'escala', dec: 1 },
    { chave: 'molaDianteira', rotulo: 'Mola dianteira', unidade: 'N/mm', dec: 1 },
    { chave: 'molaTraseira', rotulo: 'Mola traseira', unidade: 'N/mm', dec: 1 },
    { chave: 'alturaDianteira', rotulo: 'Altura dianteira', unidade: 'cm', dec: 1 },
    { chave: 'alturaTraseira', rotulo: 'Altura traseira', unidade: 'cm', dec: 1 },
    { chave: 'retornoDianteiro', rotulo: 'Amortecimento retorno dianteiro', unidade: 'escala', dec: 1 },
    { chave: 'retornoTraseiro', rotulo: 'Amortecimento retorno traseiro', unidade: 'escala', dec: 1 },
    { chave: 'compDianteira', rotulo: 'Amortecimento compressão dianteiro', unidade: 'escala', dec: 1 },
    { chave: 'compTraseira', rotulo: 'Amortecimento compressão traseiro', unidade: 'escala', dec: 1 },
    { chave: 'aeroDianteira', rotulo: 'Aero dianteira', unidade: 'kgf', dec: 1 },
    { chave: 'aeroTraseira', rotulo: 'Aero traseira', unidade: 'kgf', dec: 1 },
    { chave: 'freioBalanco', rotulo: 'Balanço de freio (% dianteiro)', unidade: '%', dec: 1 },
    { chave: 'freioPressao', rotulo: 'Pressão de freio', unidade: '%', dec: 1 },
    { chave: 'diffDiantAcel', rotulo: 'Diferencial dianteiro aceleração', unidade: '%', dec: 1 },
    { chave: 'diffDiantDesac', rotulo: 'Diferencial dianteiro desaceleração', unidade: '%', dec: 1 },
    { chave: 'diffTrasAcel', rotulo: 'Diferencial traseiro aceleração', unidade: '%', dec: 1 },
    { chave: 'diffTrasDesac', rotulo: 'Diferencial traseiro desaceleração', unidade: '%', dec: 1 },
    { chave: 'diffCentro', rotulo: 'Repartição central AWD (% traseiro)', unidade: '%', dec: 1 }
];

/**
 * Bloco de texto com o setup base já calculado pelo motor físico, para o
 * agente revisar em vez de recalcular do zero.
 */
function montarBlocoRevisao(setupBase, formulas) {
    const linhas = CAMPOS.map(c => {
        const valor = setupBase[c.chave];
        const formula = formulas && formulas[c.chave] ? ` | ${formulas[c.chave]}` : '';
        return `- ${c.chave} (${c.rotulo}, ${c.unidade}): ${valor}${formula}`;
    });

    return linhas.join('\n');
}

/**
 * Instrução de pente fino enviada ao agente junto com o bloco de revisão.
 */
function instrucoesPenteFino() {
    return `Você NÃO está calculando a tunagem do zero. O motor físico local já calculou os 26 valores abaixo.
Sua tarefa é um PENTE FINO sobre esses valores:

1. Revise cada um dos 26 campos contra a ficha do carro, os limites físicos e a memória de cálculo.
2. Só altere um campo quando houver motivo técnico real (erro de fórmula, valor fora de coerência com a massa, potência, composto ou uso, ou conflito entre subsistemas). Se o valor base estiver correto, mantenha-o exatamente igual.
3. Toda alteração precisa de justificativa objetiva em uma frase, citando a grandeza física ou o limite envolvido.
4. O campo "setup" da resposta deve conter os valores REVISADOS (o que será aplicado no carro), sempre dentro dos limites mínimos e máximos.
5. O campo "revisao.itens" deve listar os 26 campos com valorBase, valorRevisado, alterado (true/false) e justificativa.
6. O campo "revisao.parecerFinal" resume em 1 a 3 frases o resultado do pente fino (o que foi corrigido e o que foi mantido).
7. Não invente dados do jogo: use apenas a ficha, os limites, o diagnóstico e o catálogo fornecidos.`;
}

/**
 * Schema JSON do bloco de revisão devolvido pelo agente.
 */
function schemaRevisao() {
    return {
        type: 'object',
        properties: {
            parecerFinal: { type: 'string' },
            itens: {
                type: 'array',
                items: {
                    type: 'object',
                    properties: {
                        campo: { type: 'string' },
                        valorBase: { type: 'number' },
                        valorRevisado: { type: 'number' },
                        alterado: { type: 'boolean' },
                        justificativa: { type: 'string' }
                    },
                    required: ['campo', 'valorBase', 'valorRevisado', 'alterado', 'justificativa']
                }
            }
        },
        required: ['parecerFinal', 'itens']
    };
}

/**
 * Compara o setup base (motor físico) com o setup revisado (agente) e
 * devolve o diff campo a campo, marcando também os valores que precisaram
 * ser cortados pelos limites do carro.
 */
function compararRevisao({ setupBase, setupRevisado, setupBruto, revisaoAgente }) {
    const justificativas = {};
    if (revisaoAgente && Array.isArray(revisaoAgente.itens)) {
        revisaoAgente.itens.forEach(it => {
            if (it && it.campo) justificativas[it.campo] = it.justificativa || '';
        });
    }

    const alteracoes = CAMPOS.map(c => {
        const base = Number(setupBase[c.chave]);
        const revisado = Number(setupRevisado[c.chave]);
        const bruto = (setupBruto && setupBruto[c.chave] !== undefined && setupBruto[c.chave] !== null)
            ? Number(setupBruto[c.chave])
            : revisado;
        const delta = roundTo(revisado - base, c.dec);

        return {
            campo: c.chave,
            rotulo: c.rotulo,
            unidade: c.unidade,
            valorBase: base,
            valorRevisado: revisado,
            delta,
            alterado: Math.abs(delta) > 0,
            limitado: Math.abs(bruto - revisado) > 1e-9,
            justificativa: justificativas[c.chave] || ''
        };
    });

    const alteradas = alteracoes.filter(a => a.alterado);

    return {
        totalCampos: alteracoes.length,
        totalAlterados: alteradas.length,
        totalLimitados: alteracoes.filter(a => a.limitado).length,
        parecerFinal: (revisaoAgente && revisaoAgente.parecerFinal) || '',
        alteracoes,
        alteradas
    };
}

module.exports = {
    CAMPOS,
    montarBlocoRevisao,
    instrucoesPenteFino,
    schemaRevisao,
    compararRevisao
};
