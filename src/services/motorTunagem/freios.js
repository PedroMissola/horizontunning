/**
 * 7. Freios: balanço pela transferência longitudinal de carga na frenagem e
 * pressão pela velocidade máxima e pelo coeficiente de atrito do composto.
 */

const { clamp, roundTo, fmt } = require('./util');

function calcularFreios(e) {
    const { fracDiant, gLat, hSobreL, velMax, pneu, lim } = e;

    const decelDesign = 0.9 * gLat;
    const transferPct = decelDesign * hSobreL * 100;
    const freioBalancoBruto = fracDiant * 100 + transferPct;
    const freioBalanco = roundTo(clamp(freioBalancoBruto, lim.freioBalancoMin, lim.freioBalancoMax), 1);
    const freioPressaoBruta = 100 + ((velMax - 200) / 200) * 8 + (pneu.mu - 1) * 15;
    const freioPressao = roundTo(clamp(freioPressaoBruta, lim.freioPressaoMin, lim.freioPressaoMax), 1);

    const formulas = {
        freioBalanco: `peso diant ${fmt(fracDiant * 100, 1)}% + transferência (${fmt(decelDesign)} g × h/L ${hSobreL} × 100 = ${fmt(transferPct, 1)}%) = ${fmt(freioBalancoBruto, 1)}% -> clamp [${lim.freioBalancoMin}, ${lim.freioBalancoMax}] = ${freioBalanco}`,
        freioPressao: `100 + (${velMax} - 200)/200 × 8 + (μ ${fmt(pneu.mu)} - 1) × 15 = ${fmt(freioPressaoBruta, 1)}% -> clamp [${lim.freioPressaoMin}, ${lim.freioPressaoMax}] = ${freioPressao}`
    };

    return { freioBalanco, freioPressao, decelDesign, transferPct, formulas };
}

module.exports = { calcularFreios };
