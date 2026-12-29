/**
 * Constantes do motor de cálculo físico de tunagem (Horizon Tunning).
 *
 * As constantes empíricas estão isoladas aqui (COMPOSTOS, MR e ESTILOS) para
 * calibração futura com dados de telemetria ou catálogo do jogo.
 */

const G = 9.81;
const RHO_AR = 1.225;

// Coeficiente de atrito lateral (μ), pressão base e delta traseiro por composto.
//
// pressaoBase: valores de referência publicados para o FH6 (ForzaFire, guia de
// pneus e rodas, 20/05/2026) — Street 2.14, Sport 2.17, Semi-Slick 2.21,
// Race Slicks 2.24, Rally 2.00-2.07, Off-Road 1.93-2.07, Drift 1.38-1.79 bar.
// O guia do FH6 Meta mede Rally em 2.2-2.3 bar (31.8-33.4 PSI), acima do
// ForzaFire; ficamos com o valor mais conservador.
//
// mu: o jogo NÃO publica o coeficiente de atrito de cada composto. Os valores
// abaixo são estimativas de literatura (rua ~1.0, semi-slick ~1.3, slick ~1.45)
// mantidas apenas em ordem relativa (Slick > Semi-Slick > Esportivo > Rua).
// A única medida pública de ganho relativo é que o Semi-Slick rende ~4-5% mais
// aderência que o Rally.
//
// deltaTras: diferença traseira-dianteira recomendada por tração/composto.
const COMPOSTOS = {
    'Slick':      { mu: 1.45, pressaoBase: 2.24, deltaTras: -0.05, ganhoCamber: 1.55, ganhoToe: 0.06 },
    'Semi-Slick': { mu: 1.30, pressaoBase: 2.21, deltaTras: -0.05, ganhoCamber: 1.40, ganhoToe: 0.07 },
    'Esportivo':  { mu: 1.15, pressaoBase: 2.17, deltaTras: -0.05, ganhoCamber: 1.25, ganhoToe: 0.08 },
    'Rua':        { mu: 1.00, pressaoBase: 2.14, deltaTras: -0.05, ganhoCamber: 1.10, ganhoToe: 0.09 },
    'Arrancada':  { mu: 1.35, pressaoBase: 2.21, deltaTras: -0.48, ganhoCamber: 0.55, ganhoToe: 0.05 },
    'Rally':      { mu: 1.05, pressaoBase: 2.03, deltaTras:  0.00, ganhoCamber: 1.00, ganhoToe: 0.10 }
};

// Motion ratio típico (suspensão duplo A / multilink).
const MR = { dianteira: 0.95, traseira: 0.90 };

// Parâmetros por estilo de pilotagem.
const ESTILOS = {
    'Circuito':       { freq: 2.6, clA: 2.6, travel: 0.040, rollGrad: 1.0, aeroBias: -0.04 },
    'Circuito e Rua': { freq: 2.1, clA: 2.0, travel: 0.055, rollGrad: 1.4, aeroBias: -0.05 },
    'Drift':          { freq: 2.2, clA: 1.2, travel: 0.050, rollGrad: 1.8, aeroBias:  0.00 },
    'Arrancada':      { freq: 1.9, clA: 0.6, travel: 0.060, rollGrad: 2.5, aeroBias:  0.00 },
    'Rally':          { freq: 1.7, clA: 1.0, travel: 0.080, rollGrad: 2.2, aeroBias:  0.00 }
};

module.exports = { G, RHO_AR, COMPOSTOS, MR, ESTILOS };
