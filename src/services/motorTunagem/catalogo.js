/**
 * Consulta ao catálogo FH6 (forza.net/fh6engines).
 *
 * Reconhece o carro pelo nome e devolve PI, classe, tipo, motor de fábrica,
 * fator de preparação (potência atual sobre a de estoque), entrega de torque
 * por aspiração e o swap sugerido.
 */

const {
    buscarCarro,
    buscarMotor,
    sugerirSwap,
    entregaTorquePorAspiracao,
    hpParaKw,
    lbftParaNm
} = require('../../data/catalogoFH6');
const { clamp } = require('./util');

function consultarCatalogo(s, potencia, fatorCilindrada, estilo) {
    const nomeCarro = s.nomeCarro || s.nome || '';
    const carroCatalogo = buscarCarro(nomeCarro);
    const motorEstoque = carroCatalogo && carroCatalogo.motorEstoque ? buscarMotor(carroCatalogo.motorEstoque) : null;
    const potenciaEstoqueKw = motorEstoque ? hpParaKw(motorEstoque.hp) : null;
    const torqueEstoqueNm = motorEstoque ? lbftParaNm(motorEstoque.torqueLbFt) : null;
    const fatorPotencia = potenciaEstoqueKw ? potencia / potenciaEstoqueKw : null;
    const entregaTorqueBase = entregaTorquePorAspiracao(motorEstoque ? motorEstoque.asp : null);
    const entregaTorque = clamp(entregaTorqueBase * fatorCilindrada, 0.55, 1.60);
    const swapSugerido = carroCatalogo
        ? sugerirSwap(carroCatalogo, { preferenciaAspiracao: estilo === 'Arrancada' ? 'TT' : null })
        : null;

    return {
        nomeCarro, carroCatalogo, motorEstoque,
        potenciaEstoqueKw, torqueEstoqueNm, fatorPotencia,
        entregaTorqueBase, entregaTorque, swapSugerido
    };
}

module.exports = { consultarCatalogo };
