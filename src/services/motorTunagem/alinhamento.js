/**
 * 6. Alinhamento: cambagem por g lateral e ganho do composto, convergência
 * (toe) e caster, com sobrescrita por estilo de pilotagem.
 */

const { clamp, roundTo, fmt } = require('./util');

function calcularAlinhamento(e) {
    const { gLat, pneu, composto, usoUrbano, velMax, estilo, lim } = e;

    let camberDianteiro = -(gLat * pneu.ganhoCamber);
    let camberTraseiro = -(gLat * pneu.ganhoCamber * 0.72);
    let toeDianteiro = pneu.ganhoToe * (usoUrbano ? 1.0 : 0.8);
    let toeTraseiro = 0.15 * (usoUrbano ? 1.0 : 0.8);
    let casterDianteiro = 6.2 + ((velMax - 300) / 100) * 0.4;

    if (estilo === 'Drift') {
        camberDianteiro = -4.2; camberTraseiro = -0.5;
        toeDianteiro = -0.20; toeTraseiro = 0.10; casterDianteiro = 6.8;
    } else if (estilo === 'Arrancada') {
        camberDianteiro = -0.5; camberTraseiro = -0.3;
        toeDianteiro = 0.05; toeTraseiro = 0.20; casterDianteiro = 5.0;
    } else if (estilo === 'Rally') {
        camberDianteiro = -1.3; camberTraseiro = -0.9;
        toeDianteiro = 0.05; toeTraseiro = 0.15; casterDianteiro = 5.4;
    }

    camberDianteiro = roundTo(clamp(camberDianteiro, lim.camberDiantMin, lim.camberDiantMax), 1);
    camberTraseiro = roundTo(clamp(camberTraseiro, lim.camberTrasMin, lim.camberTrasMax), 1);
    toeDianteiro = roundTo(clamp(toeDianteiro, lim.toeDiantMin, lim.toeDiantMax), 2);
    toeTraseiro = roundTo(clamp(toeTraseiro, lim.toeTrasMin, lim.toeTrasMax), 2);
    casterDianteiro = roundTo(clamp(casterDianteiro, lim.casterMin, lim.casterMax), 1);

    const formulas = {
        camberDianteiro: `-gLat ${fmt(gLat)} × ganho ${fmt(pneu.ganhoCamber)} (${composto}) = ${fmt(camberDianteiro)}° -> clamp [${lim.camberDiantMin}, ${lim.camberDiantMax}]`,
        camberTraseiro: `-gLat ${fmt(gLat)} × ganho ${fmt(pneu.ganhoCamber)} × 0.72 = ${fmt(camberTraseiro)}° -> clamp [${lim.camberTrasMin}, ${lim.camberTrasMax}]`,
        toeDianteiro: `ganho ${fmt(pneu.ganhoToe)} (${composto}) × ${usoUrbano ? '1.0 urbano' : '0.8 pista'} = ${fmt(toeDianteiro)}°`,
        toeTraseiro: `0.15 × ${usoUrbano ? '1.0 urbano' : '0.8 pista'} = ${fmt(toeTraseiro)}°`,
        casterDianteiro: `6.2 + (${velMax} - 300)/100 × 0.4 = ${fmt(casterDianteiro)}° -> clamp [${lim.casterMin}, ${lim.casterMax}]`
    };

    return {
        camberDianteiro, camberTraseiro,
        toeDianteiro, toeTraseiro, casterDianteiro,
        formulas
    };
}

module.exports = { calcularAlinhamento };
