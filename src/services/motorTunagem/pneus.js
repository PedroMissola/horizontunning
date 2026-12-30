/**
 * 9. Pneus: pressão base por composto (ForzaFire/FH6 Meta) com correção de
 * peso (~0.00028 bar por kg acima de 1200 kg) e de velocidade, mais o delta
 * traseiro próprio do composto.
 */

const { clamp, roundTo, fmt } = require('./util');

function calcularPneus(e) {
    const { pneu, composto, peso, velMax, transmissao, lim } = e;

    const boostVel = velMax > 320 ? 0.05 : 0;
    const boostPeso = clamp((peso - 1200) * 0.00028, -0.15, 0.25);
    const deltaTras = transmissao === 'FWD' ? 0 : pneu.deltaTras;
    const pneuDianteiro = roundTo(clamp(pneu.pressaoBase + boostVel + boostPeso, lim.pneuDiantMin, lim.pneuDiantMax), 2);
    const pneuTraseiro = roundTo(clamp(pneu.pressaoBase + boostVel + boostPeso + deltaTras, lim.pneuTrasMin, lim.pneuTrasMax), 2);

    const formulas = {
        pneuDianteiro: `base ${fmt(pneu.pressaoBase)} (${composto}, referência FH6) + ${fmt(boostPeso)} (peso ${fmt(peso, 0)} kg) + ${fmt(boostVel)} (vel > 320) = ${pneuDianteiro} bar`,
        pneuTraseiro: `base ${fmt(pneu.pressaoBase)} + ${fmt(boostPeso)} + ${fmt(boostVel)} + delta traseiro ${fmt(deltaTras)} (${transmissao === 'FWD' ? 'FWD simétrico' : composto}) = ${pneuTraseiro} bar`
    };

    return { pneuDianteiro, pneuTraseiro, boostVel, boostPeso, deltaTras, formulas };
}

module.exports = { calcularPneus };
