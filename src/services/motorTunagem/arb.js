/**
 * 4. Barras estabilizadoras (ARB): distribuição da rigidez de rolagem entre os
 * eixos conforme a tração e o peso dianteiro.
 */

const { clamp, roundTo, fmt } = require('./util');

function calcularArb(e) {
    const { transmissao, fracDiant, lim } = e;

    let pctArbD;
    if (transmissao === 'FWD') pctArbD = 0.30;
    else if (transmissao === 'AWD') pctArbD = clamp(fracDiant - 0.10, 0.25, 0.70);
    else pctArbD = clamp(fracDiant - 0.05, 0.25, 0.70);
    const pctArbT = 1 - pctArbD;

    const arbDianteira = roundTo(clamp(lim.arbDiantMin + (lim.arbDiantMax - lim.arbDiantMin) * pctArbD, lim.arbDiantMin, lim.arbDiantMax), 1);
    const arbTraseira = roundTo(clamp(lim.arbTrasMin + (lim.arbTrasMax - lim.arbTrasMin) * pctArbT, lim.arbTrasMin, lim.arbTrasMax), 1);

    const formulas = {
        arbDianteira: `fração de rigidez de rolagem dianteira ${fmt(pctArbD, 3)} (${transmissao}, peso diant ${fmt(fracDiant * 100, 1)}%) -> ${lim.arbDiantMin} + ${fmt(lim.arbDiantMax - lim.arbDiantMin)} × ${fmt(pctArbD, 3)} = ${arbDianteira}`,
        arbTraseira: `fração traseira ${fmt(pctArbT, 3)} -> ${lim.arbTrasMin} + ${fmt(lim.arbTrasMax - lim.arbTrasMin)} × ${fmt(pctArbT, 3)} = ${arbTraseira}`
    };

    return { arbDianteira, arbTraseira, pctArbD, pctArbT, formulas };
}

module.exports = { calcularArb };
