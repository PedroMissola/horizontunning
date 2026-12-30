/**
 * 1. Aerodinâmica: carga aerodinâmica a velocidade máxima (q = ½ρv², ClA por
 * estilo), balanço dianteiro/traseiro e as asas dentro dos limites.
 */

const { clamp, roundTo, fmt } = require('./util');

function calcularAerodinamica(e) {
    const { cfg, usoUrbano, fracDiant, posicaoMotor, lim, estilo, qMax } = e;

    const motorTraseiro = /traseiro|central/i.test(posicaoMotor);
    const clA = cfg.clA * (usoUrbano ? 0.85 : 1.0);
    const aeroBiasFront = clamp(fracDiant + cfg.aeroBias + (motorTraseiro ? 0.03 : 0), 0.40, 0.75);
    const clAFront = clA * aeroBiasFront;
    const clARear = clA * (1 - aeroBiasFront);
    const fracAeroD = clamp((clAFront - 0.4) / 1.6, 0, 1);
    const fracAeroT = clamp((clARear - 0.4) / 1.6, 0, 1);
    const aeroDianteira = roundTo(clamp(lim.aeroDiantMin + (lim.aeroDiantMax - lim.aeroDiantMin) * fracAeroD, lim.aeroDiantMin, lim.aeroDiantMax), 1);
    const aeroTraseira = roundTo(clamp(lim.aeroTrasMin + (lim.aeroTrasMax - lim.aeroTrasMin) * fracAeroT, lim.aeroTrasMin, lim.aeroTrasMax), 1);

    const downforceTotal = qMax * clA;
    const downforceDiant = downforceTotal * aeroBiasFront;
    const downforceTras = downforceTotal * (1 - aeroBiasFront);

    const formulas = {
        aeroDianteira: `ClA total ${fmt(clA)} (${estilo}${usoUrbano ? ', urbano -15%' : ''}); balanço dianteiro ${fmt(aeroBiasFront * 100, 1)}% -> ClA diant ${fmt(clAFront)} -> fração ${fmt(fracAeroD, 3)} da faixa [${lim.aeroDiantMin}, ${lim.aeroDiantMax}] = ${aeroDianteira}`,
        aeroTraseira: `ClA traseiro ${fmt(clARear)} -> fração ${fmt(fracAeroT, 3)} da faixa [${lim.aeroTrasMin}, ${lim.aeroTrasMax}] = ${aeroTraseira}`
    };

    return {
        aeroDianteira, aeroTraseira,
        clA, aeroBiasFront, clAFront, clARear,
        downforceTotal, downforceDiant, downforceTras,
        formulas
    };
}

module.exports = { calcularAerodinamica };
