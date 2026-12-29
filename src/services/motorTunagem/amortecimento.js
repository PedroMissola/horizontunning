/**
 * 3. Amortecimento: razão de amortecimento (ζ) para retorno e compressão,
 * ajustada pela distribuição de peso e mapeada para a escala do jogo.
 */

const { clamp, roundTo, fmt } = require('./util');

function calcularAmortecimento(e) {
    const { usoUrbano, fracDiant, fracTras, lim } = e;

    const zetaReb = usoUrbano ? 0.55 : 0.65;
    const zetaComp = usoUrbano ? 0.35 : 0.40;
    const zetaRebD = clamp(zetaReb * (fracDiant / 0.5), 0.20, 1.00);
    const zetaRebT = clamp(zetaReb * (fracTras / 0.5), 0.20, 1.00);
    const zetaCompD = clamp(zetaComp * (fracDiant / 0.5), 0.15, 0.90);
    const zetaCompT = clamp(zetaComp * (fracTras / 0.5), 0.15, 0.90);

    const mapZeta = (z, min, max) => min + (max - min) * clamp((z - 0.10) / 1.10, 0, 1);

    const retornoDianteiro = roundTo(clamp(mapZeta(zetaRebD, lim.retornoDiantMin, lim.retornoDiantMax), lim.retornoDiantMin, lim.retornoDiantMax), 1);
    const retornoTraseiro = roundTo(clamp(mapZeta(zetaRebT, lim.retornoTrasMin, lim.retornoTrasMax), lim.retornoTrasMin, lim.retornoTrasMax), 1);
    const compDianteira = roundTo(clamp(mapZeta(zetaCompD, lim.compDiantMin, lim.compDiantMax), lim.compDiantMin, lim.compDiantMax), 1);
    const compTraseira = roundTo(clamp(mapZeta(zetaCompT, lim.compTrasMin, lim.compTrasMax), lim.compTrasMin, lim.compTrasMax), 1);

    const formulas = {
        retornoDianteiro: `ζ_retorno alvo ${fmt(zetaReb)} × (${fmt(fracDiant)}/0.50) = ${fmt(zetaRebD, 3)}; escala [${lim.retornoDiantMin}, ${lim.retornoDiantMax}] mapeada para ζ [0.10, 1.20] -> ${retornoDianteiro}`,
        retornoTraseiro: `ζ_retorno alvo ${fmt(zetaReb)} × (${fmt(fracTras)}/0.50) = ${fmt(zetaRebT, 3)} -> ${retornoTraseiro}`,
        compDianteira: `ζ_compressão alvo ${fmt(zetaComp)} × (${fmt(fracDiant)}/0.50) = ${fmt(zetaCompD, 3)} -> ${compDianteira}`,
        compTraseira: `ζ_compressão alvo ${fmt(zetaComp)} × (${fmt(fracTras)}/0.50) = ${fmt(zetaCompT, 3)} -> ${compTraseira}`
    };

    return {
        retornoDianteiro, retornoTraseiro,
        compDianteira, compTraseira,
        zetaReb, zetaComp,
        formulas
    };
}

module.exports = { calcularAmortecimento };
