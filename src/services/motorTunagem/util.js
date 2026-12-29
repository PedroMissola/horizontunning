/**
 * Utilitários numéricos e de formatação usados por todos os módulos do motor.
 */

function clamp(v, lo, hi) {
    const num = parseFloat(v);
    if (isNaN(num)) return lo;
    return Math.min(hi, Math.max(lo, num));
}

function roundTo(v, decimals = 1) {
    const f = Math.pow(10, decimals);
    return Math.round(v * f) / f;
}

function fmt(v, d = 2) {
    return Number(v).toFixed(d);
}

module.exports = { clamp, roundTo, fmt };
