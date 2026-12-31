export type Drivetrain = 'AWD' | 'RWD' | 'FWD';
export type EnginePosition = 'Dianteiro' | 'Central' | 'Traseiro';
export type PowerUnit = 'kW' | 'cv' | 'hp' | 'PS';
export type TorqueUnit = 'Nm' | 'kgfm';
export type DrivingStyle = 'Circuito' | 'Circuito e Rua' | 'Drift' | 'Arrancada' | 'Rally';
export type TireCompound = 'Slick' | 'Semi-Slick' | 'Esportivo' | 'Rua' | 'Arrancada' | 'Rally';

export const DRIVETRAINS: readonly Drivetrain[] = ['AWD', 'RWD', 'FWD'];
export const ENGINE_POSITIONS: readonly EnginePosition[] = ['Dianteiro', 'Central', 'Traseiro'];
export const POWER_UNITS: readonly PowerUnit[] = ['kW', 'cv', 'hp', 'PS'];
export const TORQUE_UNITS: readonly TorqueUnit[] = ['Nm', 'kgfm'];
export const TIRE_COMPOUNDS: readonly TireCompound[] = [
  'Slick',
  'Semi-Slick',
  'Esportivo',
  'Rua',
  'Arrancada',
  'Rally',
];

export const DRIVING_STYLES: ReadonlyArray<{ value: DrivingStyle; label: string }> = [
  { value: 'Circuito', label: 'Circuito (Corrida)' },
  { value: 'Circuito e Rua', label: 'Circuito e Rua' },
  { value: 'Drift', label: 'Drift' },
  { value: 'Rally', label: 'Rally / Off-road' },
  { value: 'Arrancada', label: 'Arrancada' },
];

export const DEFAULT_DRIVING_STYLE_STORAGE_KEY = 'ht_default_driving_style';

export type GarageLimits = Record<string, number>;

export interface GarageCar {
  id: number;
  nome: string;
  descricao: string;
  potencia: number;
  unidadePotencia: PowerUnit;
  torque: number;
  unidadeTorque: TorqueUnit;
  peso: number;
  pesoDianteira: number;
  cilindrada: number;
  transmissao: Drivetrain;
  posicaoMotor: EnginePosition;
  velocidadeMaxima: number;
  acel0a97: number;
  acel0a161: number;
  gLateral: number;
  tipoPneu: string;
  estiloPilotagem: string;
  usoUrbano: boolean;
  corCarro: string;
  limites: GarageLimits;
  criadoEm?: string | null;
  atualizadoEm?: string | null;
}

export interface GarageCarPayload {
  nome: string;
  descricao?: string;
  potencia?: number;
  unidadePotencia?: PowerUnit;
  torque?: number;
  unidadeTorque?: TorqueUnit;
  peso?: number;
  pesoDianteira?: number;
  cilindrada?: number;
  transmissao?: Drivetrain;
  posicaoMotor?: EnginePosition;
  velocidadeMaxima?: number;
  acel0a97?: number;
  acel0a161?: number;
  gLateral?: number;
  tipoPneu?: string;
  estiloPilotagem?: string;
  usoUrbano?: boolean;
  corCarro?: string;
  limites?: GarageLimits;
}

export interface SetupSummary {
  id: number;
  nomeSetup: string;
  carId: number | null;
  nomeCarro: string | null;
  estiloPilotagem: string;
  scoreFinal: number;
  geradoPorIa: boolean;
  explicacaoIa: string;
  criadoEm: string | null;
}

export interface SetupDetail extends SetupSummary {
  dados: Record<string, number | string | boolean | null | undefined>;
}

export interface CatalogCarSummary {
  id: number | string;
  slug: string;
  year?: number | null;
  make?: string | null;
  displayName: string;
  pi?: number | null;
  classLetter?: string | null;
  drivetrain?: string | null;
  curbWeightKg?: number | null;
  weightDistFront?: number | null;
  numGears?: number | null;
  hasFullPhysics?: boolean;
}

export interface CatalogCarDetail extends CatalogCarSummary {
  country?: string | null;
  bucket?: string | null;
  specs?: {
    time0to60Sec?: number | null;
    time0to100Sec?: number | null;
    topSpeedMph?: number | null;
    stockEngineName?: string | null;
    stockEnginePowerKw?: number | null;
    stockEngineTorqueNm?: number | null;
    displacementL?: number | null;
    enginePosition?: string | null;
    latG60?: number | null;
    latG120?: number | null;
    redlineRpm?: number | null;
    frontDownforceClampKg?: number | null;
    rearDownforceClampKg?: number | null;
  } | null;
  tuningBounds?: Record<string, unknown> | null;
  stockEngine?: {
    id?: string;
    nome?: string;
    dispL?: number | null;
    hp?: number | null;
    kw?: number | null;
    torqueNm?: number | null;
  } | null;
}

export interface TunerGroup {
  id: string;
  rotulo: string;
  ordem?: number;
}

export interface TunerFieldMeta {
  chave: string;
  rotulo: string;
  grupo: string;
  unidade: string;
  dec: number;
  step: number;
  computavel?: boolean;
}

export interface UserGarageSettings {
  activeCarId: number | null;
  unidadePotenciaPadrao: PowerUnit;
  unidadeTorquePadrao: TorqueUnit;
  limites: GarageLimits;
  atualizadoEm?: string | null;
}

export const EDITABLE_LIMIT_FIELDS: ReadonlyArray<{
  keyMin: string;
  keyMax: string;
  label: string;
  unit: string;
  step: number;
}> = [
  { keyMin: 'pneuDiantMin', keyMax: 'pneuDiantMax', label: 'Pressão Pneu Dianteiro', unit: 'bar', step: 0.05 },
  { keyMin: 'pneuTrasMin', keyMax: 'pneuTrasMax', label: 'Pressão Pneu Traseiro', unit: 'bar', step: 0.05 },
  { keyMin: 'arbDiantMin', keyMax: 'arbDiantMax', label: 'Barra Estabilizadora Diant.', unit: 'escala', step: 0.5 },
  { keyMin: 'arbTrasMin', keyMax: 'arbTrasMax', label: 'Barra Estabilizadora Tras.', unit: 'escala', step: 0.5 },
  { keyMin: 'molaDiantMin', keyMax: 'molaDiantMax', label: 'Mola Dianteira', unit: 'N/mm', step: 0.5 },
  { keyMin: 'molaTrasMin', keyMax: 'molaTrasMax', label: 'Mola Traseira', unit: 'N/mm', step: 0.5 },
  { keyMin: 'alturaDiantMin', keyMax: 'alturaDiantMax', label: 'Altura Dianteira', unit: 'cm', step: 0.1 },
  { keyMin: 'alturaTrasMin', keyMax: 'alturaTrasMax', label: 'Altura Traseira', unit: 'cm', step: 0.1 },
  { keyMin: 'retornoDiantMin', keyMax: 'retornoDiantMax', label: 'Retorno Dianteiro', unit: 'escala', step: 0.5 },
  { keyMin: 'retornoTrasMin', keyMax: 'retornoTrasMax', label: 'Retorno Traseiro', unit: 'escala', step: 0.5 },
  { keyMin: 'compDiantMin', keyMax: 'compDiantMax', label: 'Compressão Dianteira', unit: 'escala', step: 0.5 },
  { keyMin: 'compTrasMin', keyMax: 'compTrasMax', label: 'Compressão Traseira', unit: 'escala', step: 0.5 },
  { keyMin: 'aeroDiantMin', keyMax: 'aeroDiantMax', label: 'Aerodinâmica Dianteira', unit: 'kgf', step: 1 },
  { keyMin: 'aeroTrasMin', keyMax: 'aeroTrasMax', label: 'Aerodinâmica Traseira', unit: 'kgf', step: 1 },
];

export function extractApiError(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const obj = payload as { message?: unknown; erro?: unknown; details?: Array<{ message?: string }> };
    if (typeof obj.message === 'string' && obj.message.trim()) return obj.message;
    if (typeof obj.erro === 'string' && obj.erro.trim()) return obj.erro;
    if (Array.isArray(obj.details) && obj.details[0]?.message) return obj.details[0].message;
  }
  return fallback;
}

function clampOrUndefined(value: unknown, min: number, max: number): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const num = Number(value);
  if (!Number.isFinite(num)) return undefined;
  return Math.min(max, Math.max(min, Math.round(num * 100) / 100));
}

export function mapCatalogCarToGaragePayload(detail: CatalogCarDetail): GarageCarPayload {
  const payload: GarageCarPayload = {
    nome: detail.displayName.trim().slice(0, 160),
    descricao: [
      detail.year ? String(detail.year) : null,
      detail.make || null,
      detail.classLetter && detail.pi ? `Classe ${detail.classLetter} (PI ${detail.pi})` : null,
      detail.specs?.stockEngineName || detail.stockEngine?.nome || null,
    ]
      .filter(Boolean)
      .join(' • ')
      .slice(0, 500),
    unidadePotencia: 'kW',
    unidadeTorque: 'Nm',
    tipoPneu: 'Semi-Slick',
    estiloPilotagem: 'Circuito e Rua',
    usoUrbano: false,
  };

  const rawDrive = (detail.drivetrain || '').toUpperCase();
  if (rawDrive === 'AWD' || rawDrive === 'RWD' || rawDrive === 'FWD') {
    payload.transmissao = rawDrive;
  }

  const peso = clampOrUndefined(detail.curbWeightKg, 200, 6000);
  if (peso !== undefined) payload.peso = peso;

  if (detail.weightDistFront !== null && detail.weightDistFront !== undefined) {
    const rawDist = Number(detail.weightDistFront);
    if (Number.isFinite(rawDist)) {
      const pct = rawDist > 0 && rawDist <= 1 ? rawDist * 100 : rawDist;
      const dist = clampOrUndefined(pct, 10, 90);
      if (dist !== undefined) payload.pesoDianteira = dist;
    }
  }

  const powerKw = clampOrUndefined(
    detail.specs?.stockEnginePowerKw ?? detail.stockEngine?.kw,
    1,
    5000,
  );
  if (powerKw !== undefined) payload.potencia = powerKw;

  const torqueNm = clampOrUndefined(
    detail.specs?.stockEngineTorqueNm ?? detail.stockEngine?.torqueNm,
    1,
    10000,
  );
  if (torqueNm !== undefined) payload.torque = torqueNm;

  const rawPos = (detail.specs?.enginePosition || '').trim();
  if (rawPos === 'Dianteiro' || rawPos === 'Central' || rawPos === 'Traseiro') {
    payload.posicaoMotor = rawPos;
  }

  const disp = clampOrUndefined(detail.specs?.displacementL ?? detail.stockEngine?.dispL, 0.1, 20);
  if (disp !== undefined) payload.cilindrada = disp;

  const latG = clampOrUndefined(detail.specs?.latG60 ?? detail.specs?.latG120, 0.2, 5);
  if (latG !== undefined) payload.gLateral = latG;

  if (detail.specs?.topSpeedMph) {
    const kmh = clampOrUndefined(Number(detail.specs.topSpeedMph) * 1.60934, 50, 700);
    if (kmh !== undefined) payload.velocidadeMaxima = kmh;
  }

  const acel97 = clampOrUndefined(detail.specs?.time0to60Sec, 0.3, 30);
  if (acel97 !== undefined) payload.acel0a97 = acel97;

  const acel161 = clampOrUndefined(detail.specs?.time0to100Sec, 0.5, 60);
  if (acel161 !== undefined) payload.acel0a161 = acel161;

  if (detail.tuningBounds && typeof detail.tuningBounds === 'object') {
    const tb = detail.tuningBounds as Record<string, unknown>;
    const num = (k: string): number | null => {
      const raw = tb[k];
      if (raw === null || raw === undefined || raw === '') return null;
      const v = Number(raw);
      return Number.isFinite(v) ? v : null;
    };
    const limites: GarageLimits = {};
    const setIf = (target: string, val: number | null) => {
      if (val !== null) limites[target] = val;
    };
    setIf('molaDiantMin', num('spring_front_min_nmm'));
    setIf('molaDiantMax', num('spring_front_max_nmm'));
    setIf('molaTrasMin', num('spring_rear_min_nmm'));
    setIf('molaTrasMax', num('spring_rear_max_nmm'));

    const rhFMin = num('ride_height_front_min_mm');
    const rhFMax = num('ride_height_front_max_mm');
    const rhRMin = num('ride_height_rear_min_mm');
    const rhRMax = num('ride_height_rear_max_mm');
    if (rhFMin !== null && rhFMin > 0) limites.alturaDiantMin = Math.round((rhFMin / 10) * 10) / 10;
    if (rhFMax !== null && rhFMax > 0) limites.alturaDiantMax = Math.round((rhFMax / 10) * 10) / 10;
    if (rhRMin !== null && rhRMin > 0) limites.alturaTrasMin = Math.round((rhRMin / 10) * 10) / 10;
    if (rhRMax !== null && rhRMax > 0) limites.alturaTrasMax = Math.round((rhRMax / 10) * 10) / 10;

    setIf('arbDiantMin', num('arb_front_min'));
    setIf('arbDiantMax', num('arb_front_max'));
    setIf('arbTrasMin', num('arb_rear_min'));
    setIf('arbTrasMax', num('arb_rear_max'));

    const aeroFMax = num('aero_front_max_kg');
    if (aeroFMax !== null && aeroFMax > 0) {
      limites.aeroDiantMax = aeroFMax;
      limites.aeroDiantMin = Math.round(aeroFMax * 0.4);
    }
    const aeroRMax = num('aero_rear_max_kg');
    if (aeroRMax !== null && aeroRMax > 0) {
      limites.aeroTrasMax = aeroRMax;
      limites.aeroTrasMin = Math.round(aeroRMax * 0.4);
    }

    if (Object.keys(limites).length > 0) {
      payload.limites = limites;
    }
  }

  return payload;
}

export function formatGarageDate(raw: string | null | undefined): string {
  if (!raw) return '—';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}
