/**
 * Diagnóstico: reúne os valores derivados de todos os módulos em um objeto
 * único, usado no prompt do Gemini e devolvido pela API.
 */

const { classificarPI } = require('../../data/catalogoFH6');
const { MR, G } = require('./constantes');
const { roundTo } = require('./util');

function montarDiagnostico(e, r) {
    const { aero, molas, freios, altura } = r;

    const {
        composto, pneu, peso, fracDiant, potencia, qMax,
        mCornerD, mCornerT, hSobreL, cfg,
        potenciaBruta, unPot, torqueBruto, unTorq,
        cilindradaL, potenciaEspecificaKwL, torqueEspecificoNmL, fatorCilindrada,
        acel0a97, acel0a161, gLongLaunch, transferLaunchPct,
        aMedia161, potenciaEfetivaKw, fatorEntregaReal, fatorSquat,
        carroCatalogo, motorEstoque, potenciaEstoqueKw, torqueEstoqueNm,
        fatorPotencia, entregaTorque, swapSugerido
    } = e;

    const kWheelFinalD = molas.molaDianteira * MR.dianteira * MR.dianteira;
    const kWheelFinalT = molas.molaTraseira * MR.traseira * MR.traseira;
    const freqDiantHz = Math.sqrt((kWheelFinalD * 1000) / mCornerD) / (2 * Math.PI);
    const freqTrasHz = Math.sqrt((kWheelFinalT * 1000) / mCornerT) / (2 * Math.PI);
    const transferKg = peso * freios.decelDesign * hSobreL;
    const cargaDianteiraFreagemPct = fracDiant * 100 + freios.transferPct;

    return {
        composto,
        muPneu: pneu.mu,
        pesoKg: roundTo(peso, 0),
        pesoDianteiraPct: roundTo(fracDiant * 100, 1),
        relacaoPesoPotenciaKgKw: roundTo(peso / potencia, 2),
        pressaoDinamicaVmaxPa: roundTo(qMax, 0),
        downforceVmaxN: roundTo(aero.downforceTotal, 0),
        downforceVmaxKg: roundTo(aero.downforceTotal / G, 0),
        downforceDianteiraPct: roundTo(aero.aeroBiasFront * 100, 1),
        freqDiantHz: roundTo(freqDiantHz, 2),
        freqTrasHz: roundTo(freqTrasHz, 2),
        wheelRateDiantNmm: roundTo(kWheelFinalD, 1),
        wheelRateTrasNmm: roundTo(kWheelFinalT, 1),
        transferenciaLongitudinalKg: roundTo(transferKg, 0),
        cargaDianteiraFreagemPct: roundTo(cargaDianteiraFreagemPct, 1),
        rollGradientAlvoDegG: cfg.rollGrad,
        rakeCm: roundTo(altura.alturaTraseira - altura.alturaDianteira, 1),
        travelAlvoCm: roundTo(molas.travel * 100, 1),

        // Entradas convertidas e derivadas (unidades, cilindrada, aceleração)
        potenciaKw: roundTo(potencia, 1),
        torqueNm: roundTo(e.torque, 0),
        potenciaEntrada: roundTo(potenciaBruta, 1),
        unidadePotenciaEntrada: unPot,
        torqueEntrada: roundTo(torqueBruto, 1),
        unidadeTorqueEntrada: unTorq,
        cilindradaL: roundTo(cilindradaL, 2),
        potenciaEspecificaKwL: roundTo(potenciaEspecificaKwL, 1),
        torqueEspecificoNmL: roundTo(torqueEspecificoNmL, 1),
        fatorCilindrada: roundTo(fatorCilindrada, 3),
        acel0a97S: roundTo(acel0a97, 3),
        acel0a161S: roundTo(acel0a161, 3),
        gLongitudinalLancamento: roundTo(gLongLaunch, 2),
        transferenciaLancamentoPct: roundTo(transferLaunchPct, 1),
        aceleracaoMedia97a161Ms2: roundTo(aMedia161, 2),
        potenciaEfetivaEstimadaKw: roundTo(potenciaEfetivaKw, 1),
        fatorEntregaReal: roundTo(fatorEntregaReal, 3),
        fatorSquat: roundTo(fatorSquat, 3),

        // Catálogo FH6
        carroCatalogo: carroCatalogo ? carroCatalogo.nome : null,
        piCatalogo: carroCatalogo ? carroCatalogo.pi : null,
        classePI: carroCatalogo ? classificarPI(carroCatalogo.pi) : null,
        tipoCarroCatalogo: carroCatalogo ? carroCatalogo.tipo : null,
        motorEstoque: motorEstoque ? motorEstoque.nome : null,
        motorEstoqueAspiracao: motorEstoque ? motorEstoque.asp : null,
        potenciaEstoqueKw: potenciaEstoqueKw ? roundTo(potenciaEstoqueKw, 1) : null,
        torqueEstoqueNm: torqueEstoqueNm ? roundTo(torqueEstoqueNm, 0) : null,
        fatorPotenciaSobreEstoque: fatorPotencia ? roundTo(fatorPotencia, 2) : null,
        entregaTorquePorAspiracao: roundTo(entregaTorque, 2),
        swapSugerido: swapSugerido ? {
            motor: swapSugerido.motor.nome,
            aspiracao: swapSugerido.motor.asp,
            hp: swapSugerido.hp,
            kw: swapSugerido.kw,
            torqueNm: swapSugerido.torqueNm
        } : null
    };
}

module.exports = { montarDiagnostico };
