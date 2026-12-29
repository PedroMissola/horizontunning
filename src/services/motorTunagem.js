/**
 * Motor de cálculo físico de tunagem (Horizon Tunning) — arquivo principal.
 *
 * Modelo de dinâmica veicular que substitui as heurísticas por tabela:
 *  - carga aerodinâmica a velocidade máxima (q = ½ρv², ClA por estilo)
 *  - frequência natural de suspensão e taxa de mola na roda (wheel rate)
 *    com motion ratio
 *  - razão de amortecimento (ζ) para retorno e compressão
 *  - distribuição de rigidez de rolagem (ARB) e balanço aerodinâmico
 *  - transferência longitudinal de carga para o balanço de freios
 *  - coeficiente de atrito lateral por composto de pneu
 *
 * Cada bloco de cálculo vive em seu próprio módulo, dentro de
 * src/services/motorTunagem/, e é chamado aqui na ordem do setup:
 *
 *   entradas.js       leitura e normalização da ficha (unidades, cilindrada, 0-97/0-161)
 *   catalogo.js       consulta ao catálogo FH6 (PI, motor de estoque, swap)
 *   aerodinamica.js   asas e carga aerodinâmica
 *   molas.js          molas por frequência natural e wheel rate
 *   amortecimento.js  retorno e compressão por razão de amortecimento
 *   arb.js            barras estabilizadoras
 *   altura.js         altura por eixo (e rake)
 *   alinhamento.js    cambagem, convergência e caster
 *   freios.js         balanço e pressão
 *   diferencial.js    bloqueio por eixo
 *   pneus.js          pressão por composto, peso e velocidade
 *   diagnostico.js    valores derivados para o prompt e para a API
 *   constantes.js     constantes empíricas (COMPOSTOS, MR, ESTILOS)
 *   util.js           clamp, roundTo, fmt
 */

const { COMPOSTOS, ESTILOS, MR } = require('./motorTunagem/constantes');
const { lerEntradas } = require('./motorTunagem/entradas');
const { consultarCatalogo } = require('./motorTunagem/catalogo');
const { calcularAerodinamica } = require('./motorTunagem/aerodinamica');
const { calcularMolas } = require('./motorTunagem/molas');
const { calcularAmortecimento } = require('./motorTunagem/amortecimento');
const { calcularArb } = require('./motorTunagem/arb');
const { calcularAltura } = require('./motorTunagem/altura');
const { calcularAlinhamento } = require('./motorTunagem/alinhamento');
const { calcularFreios } = require('./motorTunagem/freios');
const { calcularDiferencial } = require('./motorTunagem/diferencial');
const { calcularPneus } = require('./motorTunagem/pneus');
const { montarDiagnostico } = require('./motorTunagem/diagnostico');

function calcularSetupFisico(fichaCarro = {}, limitesRaw = {}, instrucaoExtra = '') {
    // 0. Entradas e catálogo
    const e = lerEntradas(fichaCarro, limitesRaw);
    Object.assign(e, consultarCatalogo(e.s, e.potencia, e.fatorCilindrada, e.estilo));

    // 1..9. Blocos de cálculo
    const aero = calcularAerodinamica(e);
    const molas = calcularMolas(e, aero);
    const amortecimento = calcularAmortecimento(e);
    const arb = calcularArb(e);
    const altura = calcularAltura(e);
    const alinhamento = calcularAlinhamento(e);
    const freios = calcularFreios(e);
    const diferencial = calcularDiferencial(e);
    const pneus = calcularPneus(e);

    const diagnostico = montarDiagnostico(e, { aero, molas, freios, altura });

    const setup = {
        pneuDianteiro: pneus.pneuDianteiro,
        pneuTraseiro: pneus.pneuTraseiro,
        camberDianteiro: alinhamento.camberDianteiro,
        camberTraseiro: alinhamento.camberTraseiro,
        toeDianteiro: alinhamento.toeDianteiro,
        toeTraseiro: alinhamento.toeTraseiro,
        casterDianteiro: alinhamento.casterDianteiro,
        arbDianteira: arb.arbDianteira,
        arbTraseira: arb.arbTraseira,
        molaDianteira: molas.molaDianteira,
        molaTraseira: molas.molaTraseira,
        alturaDianteira: altura.alturaDianteira,
        alturaTraseira: altura.alturaTraseira,
        retornoDianteiro: amortecimento.retornoDianteiro,
        retornoTraseiro: amortecimento.retornoTraseiro,
        compDianteira: amortecimento.compDianteira,
        compTraseira: amortecimento.compTraseira,
        aeroDianteira: aero.aeroDianteira,
        aeroTraseira: aero.aeroTraseira,
        freioBalanco: freios.freioBalanco,
        freioPressao: freios.freioPressao,
        diffDiantAcel: diferencial.diffDiantAcel,
        diffDiantDesac: diferencial.diffDiantDesac,
        diffTrasAcel: diferencial.diffTrasAcel,
        diffTrasDesac: diferencial.diffTrasDesac,
        diffCentro: diferencial.diffCentro
    };

    const formulas = Object.assign(
        {},
        aero.formulas,
        molas.formulas,
        amortecimento.formulas,
        arb.formulas,
        altura.formulas,
        alinhamento.formulas,
        freios.formulas,
        diferencial.formulas,
        pneus.formulas
    );

    return { setup, diagnostico, formulas };
}

module.exports = { calcularSetupFisico, COMPOSTOS, ESTILOS, MR };
