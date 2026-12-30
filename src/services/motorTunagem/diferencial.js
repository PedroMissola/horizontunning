/**
 * 8. Diferencial: bloqueio por eixo conforme tração, torque, potência, entrega
 * de torque (aspiração × cilindrada), entrega real medida e demanda de tração
 * no lançamento (g longitudinal do 0-97).
 */

const { clamp, roundTo, fmt } = require('./util');

function calcularDiferencial(e) {
    const {
        transmissao, fracTras, torque, potencia,
        entregaTorque, fatorEntregaEfetiva, gLongLaunch,
        estilo, motorEstoque, fatorCilindrada
    } = e;

    let diffDiantAcel = 0, diffDiantDesac = 0, diffTrasAcel = 0, diffTrasDesac = 0, diffCentro = 0;

    // Demanda de tração no lançamento: quanto maior o g longitudinal medido
    // no 0-97, mais bloqueio o diferencial precisa para não patinar.
    const demandaTracao = clamp((gLongLaunch - 1.0) * 8, -5, 15);

    if (transmissao === 'AWD') {
        diffCentro = clamp(fracTras * 100 + 15, 50, 80);
        diffTrasAcel = clamp((50 + (torque / 1000) * 8 + (potencia / 1000) * 3) * entregaTorque * fatorEntregaEfetiva + demandaTracao, 40, 85);
        diffTrasDesac = 20;
        diffDiantAcel = clamp(20 + (torque / 1000) * 5, 15, 40);
        diffDiantDesac = 5;
    } else if (transmissao === 'RWD') {
        diffTrasAcel = clamp((60 + (torque / 1000) * 10) * entregaTorque * fatorEntregaEfetiva + demandaTracao, 50, 90);
        diffTrasDesac = 25;
    } else {
        diffDiantAcel = clamp((50 + (torque / 1000) * 10) * entregaTorque * fatorEntregaEfetiva + demandaTracao, 40, 85);
        diffDiantDesac = 15;
    }

    if (estilo === 'Drift') {
        diffTrasAcel = 95; diffTrasDesac = 85; diffCentro = 85;
    } else if (estilo === 'Arrancada') {
        diffDiantAcel = 75; diffTrasAcel = 90; diffCentro = 60;
    } else if (estilo === 'Rally') {
        diffDiantAcel = 45; diffDiantDesac = 15; diffTrasAcel = 75; diffTrasDesac = 30; diffCentro = 60;
    }

    diffDiantAcel = roundTo(clamp(diffDiantAcel, 0, 100), 1);
    diffDiantDesac = roundTo(clamp(diffDiantDesac, 0, 100), 1);
    diffTrasAcel = roundTo(clamp(diffTrasAcel, 0, 100), 1);
    diffTrasDesac = roundTo(clamp(diffTrasDesac, 0, 100), 1);
    diffCentro = roundTo(clamp(diffCentro, 0, 100), 1);

    const formulas = {
        diffCentro: transmissao === 'AWD'
            ? `AWD: peso traseiro ${fmt(fracTras * 100, 1)}% + 15 = ${fmt(fracTras * 100 + 15, 1)}% -> clamp [50, 80] = ${diffCentro}`
            : `${transmissao}: sem diferencial central (0%)`,
        diffTrasAcel: transmissao === 'FWD'
            ? 'FWD: sem diferencial traseiro (0%)'
            : `(50 + torque/1000 × 8 + potência/1000 × 3) × entrega ${fmt(entregaTorque)} (${motorEstoque ? motorEstoque.asp : 'sem motor no catálogo'} × cilindrada ${fmt(fatorCilindrada, 3)}) × entrega real ${fmt(fatorEntregaEfetiva, 3)} + demanda de tração ${fmt(demandaTracao, 1)} (${fmt(gLongLaunch)} g no 0-97) = ${fmt((50 + (torque / 1000) * 8 + (potencia / 1000) * 3) * entregaTorque * fatorEntregaEfetiva + demandaTracao, 1)} -> clamp [40, 85] = ${diffTrasAcel}`,
        diffTrasDesac: transmissao === 'FWD' ? 'FWD: sem diferencial traseiro (0%)' : `${estilo}: base ${diffTrasDesac}%`,
        diffDiantAcel: transmissao === 'RWD'
            ? 'RWD: sem diferencial dianteiro (0%)'
            : `20 + torque/1000 × 5 = ${fmt(20 + (torque / 1000) * 5, 1)} -> clamp [15, 40] = ${diffDiantAcel}`,
        diffDiantDesac: transmissao === 'RWD' ? 'RWD: sem diferencial dianteiro (0%)' : `${estilo}: base ${diffDiantDesac}%`
    };

    return {
        diffDiantAcel, diffDiantDesac,
        diffTrasAcel, diffTrasDesac, diffCentro,
        demandaTracao,
        formulas
    };
}

module.exports = { calcularDiferencial };
