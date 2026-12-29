/**
 * 5. Altura do carro: fração da faixa de altura por eixo conforme uso urbano
 * ou estilo de pilotagem (define também o rake).
 */

const { clamp, roundTo, fmt } = require('./util');

function calcularAltura(e) {
    const { usoUrbano, estilo, lim } = e;

    const pctAltD = usoUrbano ? 0.35 : (estilo === 'Rally' ? 0.80 : 0.22);
    const pctAltT = usoUrbano ? 0.45 : (estilo === 'Rally' ? 0.85 : 0.32);
    const alturaDianteira = roundTo(clamp(lim.alturaDiantMin + (lim.alturaDiantMax - lim.alturaDiantMin) * pctAltD, lim.alturaDiantMin, lim.alturaDiantMax), 1);
    const alturaTraseira = roundTo(clamp(lim.alturaTrasMin + (lim.alturaTrasMax - lim.alturaTrasMin) * pctAltT, lim.alturaTrasMin, lim.alturaTrasMax), 1);

    const formulas = {
        alturaDianteira: `fração ${fmt(pctAltD, 2)} da faixa [${lim.alturaDiantMin}, ${lim.alturaDiantMax}] (${usoUrbano ? 'urbano' : estilo}) = ${alturaDianteira}`,
        alturaTraseira: `fração ${fmt(pctAltT, 2)} da faixa [${lim.alturaTrasMin}, ${lim.alturaTrasMax}] = ${alturaTraseira}`
    };

    return { alturaDianteira, alturaTraseira, pctAltD, pctAltT, formulas };
}

module.exports = { calcularAltura };
