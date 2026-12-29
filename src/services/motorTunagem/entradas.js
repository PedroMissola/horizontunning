/**
 * Leitura e normalização das entradas da ficha do carro.
 *
 * Converte unidades para kW/Nm, deriva potência/torque específicos da
 * cilindrada, extrai as acelerações medidas (0-97 e 0-161) e monta os
 * valores de base usados por todos os módulos de cálculo.
 */

const { normalizarLimites } = require('../../controllers/carController');
const { DEFAULT_LIMITS } = require('../../database/db');
const { G, RHO_AR, COMPOSTOS, ESTILOS } = require('./constantes');
const { clamp } = require('./util');

function lerEntradas(fichaCarro = {}, limitesRaw = {}) {
    const lim = normalizarLimites(limitesRaw || DEFAULT_LIMITS);
    const s = fichaCarro || {};

    // ---------- Entradas ----------
    const peso = Math.max(300, parseFloat(s.peso) || 1449);
    const fracDiant = clamp((parseFloat(s.pesoDianteira) || 55) / 100, 0.30, 0.70);
    const fracTras = 1 - fracDiant;
    const estiloRaw = s.estiloPilotagem || 'Circuito e Rua';
    const estilo = ESTILOS[estiloRaw] ? estiloRaw : 'Circuito e Rua';
    const cfg = ESTILOS[estilo];
    const usoUrbano = s.usoUrbano !== undefined ? Boolean(s.usoUrbano) : estiloRaw.includes('Rua');
    const transmissao = String(s.transmissao || 'AWD').toUpperCase();
    const posicaoMotor = s.posicaoMotor || 'Dianteiro';
    const velMax = Math.max(80, parseFloat(s.velocidadeMaxima) || 394);
    const gLat = Math.max(0.4, parseFloat(s.gLateral) || 1.28);

    // ---------- Unidades: todo o cálculo roda em kW e Nm ----------
    const unPot = String(s.unidadePotencia || 'kW').toLowerCase();
    const unTorq = String(s.unidadeTorque || 'Nm').toLowerCase();
    const potenciaBruta = Math.max(50, parseFloat(s.potencia) || 955);
    const torqueBruto = Math.max(50, parseFloat(s.torque) || 1069);
    const potencia = (unPot === 'cv' || unPot === 'hp' || unPot === 'ps') ? potenciaBruta * 0.7355 : potenciaBruta;
    const torque = (unTorq === 'kgfm' || unTorq === 'kgf.m') ? torqueBruto * 9.80665 : torqueBruto;

    // ---------- Cilindrada: potência e torque específicos ----------
    const cilindradaL = Math.max(0.5, parseFloat(s.cilindrada) || 5.4);
    const potenciaEspecificaKwL = potencia / cilindradaL;
    const torqueEspecificoNmL = torque / cilindradaL;
    // Motor mais "espremido" por litro = mais boost, entrega de torque mais agressiva.
    const fatorCilindrada = clamp(0.80 + potenciaEspecificaKwL / 400, 0.85, 1.25);

    // ---------- Acelerações medidas (0-97 e 0-161) ----------
    const acel0a97 = clamp(parseFloat(s.acel0a97) || 1.75, 0.5, 20);
    const acel0a161 = clamp(parseFloat(s.acel0a161) || 3.567, 0.8, 40);
    const v97 = 97 / 3.6;
    const v161 = 161 / 3.6;
    const aMedia97 = v97 / acel0a97;                          // m/s² médios no 0-97
    const gLongLaunch = aMedia97 / G;                         // g longitudinal de lançamento
    const tTrecho = Math.max(0.1, acel0a161 - acel0a97);
    const aMedia161 = Math.max(0.5, (v161 - v97) / tTrecho);  // m/s² médios no trecho 97-161
    const vMediaTrecho = (v97 + v161) / 2;
    const potenciaEfetivaKw = (peso * aMedia161 * vMediaTrecho) / 1000;
    const fatorEntregaReal = clamp(potenciaEfetivaKw / potencia, 0.35, 1.15);
    const fatorEntregaEfetiva = 0.5 + 0.5 * fatorEntregaReal;
    const hSobreL = 0.19;
    const transferLaunchPct = gLongLaunch * hSobreL * 100;

    const composto = COMPOSTOS[s.tipoPneu] ? s.tipoPneu : 'Semi-Slick';
    const pneu = COMPOSTOS[composto];

    const mCornerD = (peso * fracDiant) / 2;
    const mCornerT = (peso * fracTras) / 2;
    const vMs = velMax / 3.6;
    const qMax = 0.5 * RHO_AR * vMs * vMs;

    return {
        lim, s,
        peso, fracDiant, fracTras,
        estiloRaw, estilo, cfg, usoUrbano,
        transmissao, posicaoMotor, velMax, gLat,
        unPot, unTorq, potenciaBruta, torqueBruto, potencia, torque,
        cilindradaL, potenciaEspecificaKwL, torqueEspecificoNmL, fatorCilindrada,
        acel0a97, acel0a161, v97, v161, aMedia97, gLongLaunch,
        tTrecho, aMedia161, vMediaTrecho, potenciaEfetivaKw,
        fatorEntregaReal, fatorEntregaEfetiva, hSobreL, transferLaunchPct,
        composto, pneu,
        mCornerD, mCornerT, vMs, qMax
    };
}

module.exports = { lerEntradas };
