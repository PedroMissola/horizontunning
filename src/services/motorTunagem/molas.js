/**
 * 2. Molas: frequência natural alvo, taxa de mola na roda (wheel rate) com
 * motion ratio, piso de rigidez pela carga aerodinâmica a velocidade máxima e
 * fator de agachamento (squat) a partir do 0-97 medido.
 */

const { MR } = require('./constantes');
const { clamp, roundTo, fmt } = require('./util');

function calcularMolas(e, aero) {
    const { cfg, usoUrbano, mCornerD, mCornerT, lim, velMax, acel0a97, gLongLaunch, transferLaunchPct } = e;
    const { downforceDiant, downforceTras } = aero;

    const fAlvo = cfg.freq * (usoUrbano ? 0.90 : 1.0);
    const fDiant = fAlvo * 0.97;
    const fTras = fAlvo * 1.03;
    const travel = cfg.travel * (usoUrbano ? 1.25 : 1.0);

    const kWheelFreqD = Math.pow(2 * Math.PI * fDiant, 2) * mCornerD / 1000;
    const kWheelFreqT = Math.pow(2 * Math.PI * fTras, 2) * mCornerT / 1000;
    const kWheelAeroD = (mCornerD * 9.81 + downforceDiant / 2) / (travel * 1000);
    const kWheelAeroT = (mCornerT * 9.81 + downforceTras / 2) / (travel * 1000);
    const kWheelD = Math.max(kWheelFreqD, kWheelAeroD);
    const kWheelT = Math.max(kWheelFreqT, kWheelAeroT);

    const molaDiantBruta = kWheelD / (MR.dianteira * MR.dianteira);
    // Agachamento (squat) no lançamento: a aceleração medida no 0-97 gera
    // transferência longitudinal que a mola traseira precisa controlar.
    const fatorSquat = clamp(1 + ((transferLaunchPct - 20) / 100) * 0.5, 0.90, 1.25);
    const molaTrasBruta = (kWheelT / (MR.traseira * MR.traseira)) * fatorSquat;
    const molaDianteira = roundTo(clamp(molaDiantBruta, lim.molaDiantMin, lim.molaDiantMax), 1);
    const molaTraseira = roundTo(clamp(molaTrasBruta, lim.molaTrasMin, lim.molaTrasMax), 1);

    const formulas = {
        molaDianteira: `f alvo ${fmt(fDiant)} Hz -> k_roda_freq = (2πf)²·m/1000 = ${fmt(kWheelFreqD)} N/mm; carga aero a ${velMax} km/h = ${fmt(downforceDiant / 2, 0)} N/roda + peso ${fmt(mCornerD * 9.81, 0)} N em ${fmt(travel * 100, 1)} cm de curso -> k_roda_aero = ${fmt(kWheelAeroD)} N/mm; k_roda = max = ${fmt(kWheelD)} N/mm; mola = k_roda/MR² (MR ${MR.dianteira}) = ${fmt(molaDiantBruta)} -> clamp [${lim.molaDiantMin}, ${lim.molaDiantMax}] = ${molaDianteira}`,
        molaTraseira: `f alvo ${fmt(fTras)} Hz -> k_roda_freq = ${fmt(kWheelFreqT)} N/mm; carga aero ${fmt(downforceTras / 2, 0)} N/roda + peso ${fmt(mCornerT * 9.81, 0)} N em ${fmt(travel * 100, 1)} cm -> k_roda_aero = ${fmt(kWheelAeroT)} N/mm; k_roda = max = ${fmt(kWheelT)} N/mm; × fator squat ${fmt(fatorSquat, 3)} (0-97 em ${fmt(acel0a97, 3)} s -> ${fmt(gLongLaunch)} g, transferência ${fmt(transferLaunchPct, 1)}%); mola = k_roda/MR² (MR ${MR.traseira}) = ${fmt(molaTrasBruta)} -> clamp [${lim.molaTrasMin}, ${lim.molaTrasMax}] = ${molaTraseira}`
    };

    return {
        molaDianteira, molaTraseira,
        fAlvo, fDiant, fTras, travel,
        kWheelD, kWheelT, fatorSquat,
        formulas
    };
}

module.exports = { calcularMolas };
