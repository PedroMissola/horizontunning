import type { ServerSessionUser } from '@/lib/session';

export type WorkbenchUser = ServerSessionUser;

export const CANONICAL_ESTILOS = [
  { value: 'Circuito', label: 'Circuito (Corrida)' },
  { value: 'Circuito e Rua', label: 'Circuito e Rua' },
  { value: 'Drift', label: 'Drift' },
  { value: 'Rally', label: 'Rally / Off-road' },
  { value: 'Arrancada', label: 'Arrancada' },
] as const;

export type CanonicalEstilo = (typeof CANONICAL_ESTILOS)[number]['value'];

export const CANONICAL_COMPOSTOS = [
  'Slick',
  'Semi-Slick',
  'Esportivo',
  'Rua',
  'Arrancada',
  'Rally',
] as const;

export type CanonicalComposto = (typeof CANONICAL_COMPOSTOS)[number];

export const DRIVETRAINS = ['AWD', 'RWD', 'FWD'] as const;
export type Drivetrain = (typeof DRIVETRAINS)[number];

export const ENGINE_POSITIONS = ['Dianteiro', 'Central', 'Traseiro'] as const;
export type EnginePosition = (typeof ENGINE_POSITIONS)[number];

export const POWER_UNITS = ['kW', 'cv', 'hp', 'PS'] as const;
export type PowerUnit = (typeof POWER_UNITS)[number];

export const TORQUE_UNITS = ['Nm', 'kgfm'] as const;
export type TorqueUnit = (typeof TORQUE_UNITS)[number];

export interface TunerGroup {
  id: string;
  rotulo: string;
}

export interface TunerFieldMeta {
  chave: string;
  rotulo: string;
  grupo: string;
  unidade: string;
  dec: number;
  step: number;
  minKey?: string;
  maxKey?: string;
  minFallback?: string;
  maxFallback?: string;
  minFixo?: number;
  maxFixo?: number;
  computavel?: boolean;
}

export interface VehicleSpec {
  nomeCarro: string;
  potencia: number;
  unidadePotencia: PowerUnit;
  torque: number;
  unidadeTorque: TorqueUnit;
  peso: number;
  pesoDianteira: number;
  cilindrada?: number;
  transmissao: Drivetrain;
  posicaoMotor: EnginePosition;
  velocidadeMaxima: number;
  acel0a97?: number;
  acel0a161?: number;
  gLateral?: number;
  tipoPneu: CanonicalComposto;
  estiloPilotagem: CanonicalEstilo;
  usoUrbano: boolean;
  marchas?: number;
  rpmLimite?: number;
}

export type LimitesMap = Record<string, number>;
export type SetupValues = Record<string, number>;
export type LockMap = Record<string, boolean>;

export const DEFAULT_VEHICLE: VehicleSpec = {
  nomeCarro: 'Esportivo Genérico (Base)',
  potencia: 450,
  unidadePotencia: 'kW',
  torque: 620,
  unidadeTorque: 'Nm',
  peso: 1420,
  pesoDianteira: 52,
  cilindrada: 4.0,
  transmissao: 'RWD',
  posicaoMotor: 'Dianteiro',
  velocidadeMaxima: 315,
  acel0a97: 3.1,
  acel0a161: 6.8,
  gLateral: 1.25,
  tipoPneu: 'Semi-Slick',
  estiloPilotagem: 'Circuito',
  usoUrbano: false,
  marchas: 7,
  rpmLimite: 8000,
};

/**
 * Fallback UI bounds matching src/shared/limites.js DEFAULT_LIMITS.
 * Used only for HTML input min/max attributes when a car has no custom bounds.
 */
export const DEFAULT_LIMITS_FALLBACK: LimitesMap = {
  pneuDiantMin: 1.0,
  pneuDiantMax: 3.5,
  pneuTrasMin: 1.0,
  pneuTrasMax: 3.5,
  pneuMin: 1.0,
  pneuMax: 3.5,
  camberDiantMin: -5.0,
  camberDiantMax: 5.0,
  camberTrasMin: -5.0,
  camberTrasMax: 5.0,
  camberMin: -5.0,
  camberMax: 5.0,
  toeDiantMin: -5.0,
  toeDiantMax: 5.0,
  toeTrasMin: -5.0,
  toeTrasMax: 5.0,
  toeMin: -5.0,
  toeMax: 5.0,
  casterMin: 1.0,
  casterMax: 7.0,
  arbDiantMin: 1.0,
  arbDiantMax: 65.0,
  arbTrasMin: 1.0,
  arbTrasMax: 65.0,
  arbMin: 1.0,
  arbMax: 65.0,
  molaDiantMin: 59.1,
  molaDiantMax: 295.5,
  molaTrasMin: 59.1,
  molaTrasMax: 295.5,
  molaMin: 59.1,
  molaMax: 295.5,
  alturaDiantMin: 12.1,
  alturaDiantMax: 14.8,
  alturaTrasMin: 10.8,
  alturaTrasMax: 13.5,
  alturaMin: 10.8,
  alturaMax: 14.8,
  retornoDiantMin: 1.0,
  retornoDiantMax: 20.0,
  retornoTrasMin: 1.0,
  retornoTrasMax: 20.0,
  retornoMin: 1.0,
  retornoMax: 20.0,
  compDiantMin: 1.0,
  compDiantMax: 20.0,
  compTrasMin: 1.0,
  compTrasMax: 20.0,
  compMin: 1.0,
  compMax: 20.0,
  aeroDiantMin: 94.0,
  aeroDiantMax: 179.0,
  aeroTrasMin: 112.0,
  aeroTrasMax: 219.0,
  aeroMin: 94.0,
  aeroMax: 219.0,
  freioBalancoMin: 0.0,
  freioBalancoMax: 100.0,
  freioPressaoMin: 50.0,
  freioPressaoMax: 200.0,
  diffMin: 0.0,
  diffMax: 100.0,
};

const VALID_LIMIT_KEYS = new Set<string>([
  ...Object.keys(DEFAULT_LIMITS_FALLBACK),
  'diffDiantAcelMin',
  'diffDiantAcelMax',
  'diffDiantDesacMin',
  'diffDiantDesacMax',
  'diffTrasAcelMin',
  'diffTrasAcelMax',
  'diffTrasDesacMin',
  'diffTrasDesacMax',
  'diffCentralMin',
  'diffCentralMax',
]);

export const COMPUTABLE_SETUP_KEYS = [
  'pneuDianteiro',
  'pneuTraseiro',
  'camberDianteiro',
  'camberTraseiro',
  'toeDianteiro',
  'toeTraseiro',
  'casterDianteiro',
  'arbDianteira',
  'arbTraseira',
  'molaDianteira',
  'molaTraseira',
  'alturaDianteira',
  'alturaTraseira',
  'retornoDianteiro',
  'retornoTraseiro',
  'compDianteira',
  'compTraseira',
  'aeroDianteira',
  'aeroTraseira',
  'freioBalanco',
  'freioPressao',
  'diffDiantAcel',
  'diffDiantDesac',
  'diffTrasAcel',
  'diffTrasDesac',
  'diffCentro',
] as const;

export const EVALUATE_SETUP_KEY_SET = new Set<string>([
  ...COMPUTABLE_SETUP_KEYS,
  'marchas',
  'rpmLimite',
]);

export const SETUP_DADOS_WHITELIST = new Set<string>([
  ...COMPUTABLE_SETUP_KEYS,
  'marchas',
  'rpmLimite',
  'estiloPilotagem',
  'usoUrbano',
  'transmissao',
  'posicaoMotor',
  'tipoPneu',
  'peso',
  'potencia',
  'unidadePotencia',
  'torque',
  'unidadeTorque',
  'cilindrada',
  'pesoDianteira',
  'velocidadeMaxima',
  'acel0a97',
  'acel0a161',
  'gLateral',
]);

export interface PipelineChangelogItem {
  field: string;
  label?: string;
  unit?: string;
  before: number | null;
  after: number | null;
  delta?: number | null;
  source?: 'engine' | 'agent' | 'locked';
  reason?: string;
}

export interface PipelineResponse {
  ok: boolean;
  origem?: string;
  modelo?: string;
  stage?: 'engine' | 'agent';
  avisoApi?: string | null;
  finalValues: SetupValues;
  engineValues?: SetupValues | null;
  agentValues?: SetupValues | null;
  changelog?: PipelineChangelogItem[];
  summary?: string | null;
  skippedFields?: string[];
  warnings?: string[];
  avisos?: string[];
  diagnostico?: Record<string, unknown>;
  formulas?: unknown;
}

export interface EvaluateAlert {
  nivel: 'ok' | 'warn' | 'critical';
  subsistema: string;
  titulo: string;
  detalhe: string;
}

export interface BalanceSeriesPoint {
  subsistema: string;
  dianteiro: number;
  traseiro: number;
  idealDianteiro: number;
}

export interface RollPenaltyPoint {
  delta: number;
  gripFactor: number;
  label: string;
  atual: boolean;
}

export interface SubsystemScorePoint {
  subsistema: string;
  label: string;
  score: number;
}

export interface EvaluateResponse {
  ok: boolean;
  origem: string;
  score: {
    geral: number;
    subsistemas: Record<string, number>;
  };
  alertas: EvaluateAlert[];
  charts: {
    balanceSeries: BalanceSeriesPoint[];
    rollPenaltyCurve: RollPenaltyPoint[];
    subsystemScores: SubsystemScorePoint[];
  };
  diagnostico?: Record<string, unknown>;
}

export interface CatalogCarSummary {
  id: number;
  slug: string;
  year: number | null;
  make: string | null;
  model?: string | null;
  displayName: string;
  pi: number | null;
  classLetter: string | null;
  drivetrain: string | null;
  curbWeightKg?: number | null;
  weightDistFront?: number | null;
  numGears?: number | null;
  hasFullPhysics: boolean;
}

export interface CatalogCarDetail extends CatalogCarSummary {
  country?: string | null;
  bucket?: string | null;
  specs?: {
    wheelbaseM?: number | null;
    frontTrackM?: number | null;
    rearTrackM?: number | null;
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
  };
  tuningBounds?: Record<string, unknown> | null;
  stockEngine?: {
    id?: string;
    nome?: string;
    dispL?: number | null;
    layout?: string | null;
    hp?: number | null;
    kw?: number | null;
    torqueNm?: number | null;
  } | null;
}

export interface GarageCar {
  id: number;
  nome: string;
  descricao?: string | null;
  potencia?: number | null;
  unidadePotencia?: PowerUnit | null;
  torque?: number | null;
  unidadeTorque?: TorqueUnit | null;
  peso?: number | null;
  pesoDianteira?: number | null;
  cilindrada?: number | null;
  transmissao?: Drivetrain | null;
  posicaoMotor?: EnginePosition | null;
  velocidadeMaxima?: number | null;
  acel0a97?: number | null;
  acel0a161?: number | null;
  gLateral?: number | null;
  tipoPneu?: string | null;
  estiloPilotagem?: string | null;
  usoUrbano?: boolean | null;
  corCarro?: string | null;
  limites?: LimitesMap | null;
}

export interface GarageSetupDetail {
  id: number;
  nomeSetup: string;
  carId: number | null;
  nomeCarro?: string | null;
  estiloPilotagem?: string | null;
  scoreFinal?: number | null;
  geradoPorIa?: boolean | null;
  explicacaoIa?: string | null;
  dados?: Record<string, unknown> | null;
  criadoEm?: string;
}

export class ApiRequestError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

export async function workbenchFetch<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      (payload && (payload.message || payload.erro)) ||
      `Erro HTTP ${res.status}`;
    const code = (payload && payload.code) || `HTTP_${res.status}`;
    throw new ApiRequestError(msg, res.status, code);
  }
  return payload as T;
}

export function normalizeCanonicalEstilo(raw?: string | null): CanonicalEstilo {
  if (!raw) return 'Circuito';
  const found = CANONICAL_ESTILOS.find(
    (e) => e.value.toLowerCase() === raw.trim().toLowerCase(),
  );
  if (found) return found.value;
  const low = raw.trim().toLowerCase();
  if (low.includes('drift')) return 'Drift';
  if (low.includes('arranc')) return 'Arrancada';
  if (low.includes('rally') || low.includes('rali') || low.includes('off')) return 'Rally';
  if (low.includes('rua')) return 'Circuito e Rua';
  return 'Circuito';
}

export function normalizeCanonicalComposto(raw?: string | null): CanonicalComposto {
  if (!raw) return 'Semi-Slick';
  const found = CANONICAL_COMPOSTOS.find(
    (c) => c.toLowerCase() === raw.trim().toLowerCase(),
  );
  return found ?? 'Semi-Slick';
}

export function normalizeDrivetrain(raw?: string | null): Drivetrain {
  const up = (raw || '').trim().toUpperCase();
  if (up === 'AWD' || up === 'RWD' || up === 'FWD') return up;
  return 'RWD';
}

export function normalizeEnginePosition(raw?: string | null): EnginePosition {
  const low = (raw || '').trim().toLowerCase();
  if (low.startsWith('cent') || low === 'mid' || low === 'm') return 'Central';
  if (low.startsWith('tras') || low === 'rear' || low === 'r') return 'Traseiro';
  return 'Dianteiro';
}

export function filterValidLimits(limites?: LimitesMap | null): LimitesMap {
  const out: LimitesMap = {};
  if (!limites) return out;
  for (const [k, v] of Object.entries(limites)) {
    if (VALID_LIMIT_KEYS.has(k) && typeof v === 'number' && Number.isFinite(v)) {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Strict payload builder for POST /api/v1/tuner/pipeline and POST /api/v1/agent/pipeline
 * Matches vehicleSchema (.strict()) in src/modules/tuner/schemas.js.
 */
export function buildPipelineVehiclePayload(v: VehicleSpec): Record<string, unknown> {
  const out: Record<string, unknown> = {
    nomeCarro: v.nomeCarro.trim() || 'Veículo',
    transmissao: v.transmissao,
    posicaoMotor: v.posicaoMotor,
    potencia: Number(v.potencia) || 400,
    torque: Number(v.torque) || 550,
    peso: Number(v.peso) || 1400,
    pesoDianteira: Number(v.pesoDianteira) || 52,
    velocidadeMaxima: Number(v.velocidadeMaxima) || 300,
    estiloPilotagem: v.estiloPilotagem,
    tipoPneu: v.tipoPneu,
    usoUrbano: Boolean(v.usoUrbano),
  };
  if (typeof v.cilindrada === 'number' && Number.isFinite(v.cilindrada) && v.cilindrada > 0) {
    out.cilindrada = v.cilindrada;
  }
  if (typeof v.acel0a97 === 'number' && Number.isFinite(v.acel0a97) && v.acel0a97 > 0) {
    out.acel0a97 = v.acel0a97;
  }
  if (typeof v.acel0a161 === 'number' && Number.isFinite(v.acel0a161) && v.acel0a161 > 0) {
    out.acel0a161 = v.acel0a161;
  }
  if (typeof v.gLateral === 'number' && Number.isFinite(v.gLateral) && v.gLateral > 0) {
    out.gLateral = v.gLateral;
  }
  if (typeof v.marchas === 'number' && Number.isFinite(v.marchas) && v.marchas > 0) {
    out.marchas = v.marchas;
  }
  if (typeof v.rpmLimite === 'number' && Number.isFinite(v.rpmLimite) && v.rpmLimite > 0) {
    out.rpmLimite = v.rpmLimite;
  }
  return out;
}

/**
 * Strict payload builder for POST /api/v1/tuner/evaluate
 * Matches fichaCarroSchema (.strict()) in src/modules/tuner/schemas.js.
 */
export function buildEvaluateVehiclePayload(v: VehicleSpec): Record<string, unknown> {
  const out: Record<string, unknown> = {
    nomeCarro: v.nomeCarro.trim() || 'Veículo',
    potencia: Number(v.potencia) || 400,
    unidadePotencia: v.unidadePotencia,
    torque: Number(v.torque) || 550,
    unidadeTorque: v.unidadeTorque,
    peso: Number(v.peso) || 1400,
    pesoDianteira: Number(v.pesoDianteira) || 52,
    transmissao: v.transmissao,
    posicaoMotor: v.posicaoMotor,
    velocidadeMaxima: Number(v.velocidadeMaxima) || 300,
    tipoPneu: v.tipoPneu,
    estiloPilotagem: v.estiloPilotagem,
    usoUrbano: Boolean(v.usoUrbano),
  };
  if (typeof v.cilindrada === 'number' && Number.isFinite(v.cilindrada) && v.cilindrada >= 0.1) {
    out.cilindrada = v.cilindrada;
  }
  if (typeof v.acel0a97 === 'number' && Number.isFinite(v.acel0a97) && v.acel0a97 >= 0.3) {
    out.acel0a97 = v.acel0a97;
  }
  if (typeof v.acel0a161 === 'number' && Number.isFinite(v.acel0a161) && v.acel0a161 >= 0.5) {
    out.acel0a161 = v.acel0a161;
  }
  if (typeof v.gLateral === 'number' && Number.isFinite(v.gLateral) && v.gLateral >= 0.2) {
    out.gLateral = v.gLateral;
  }
  return out;
}

/**
 * Strict payload builder for `setup` inside POST /api/v1/tuner/evaluate.
 */
export function filterEvaluateSetup(setup: SetupValues): SetupValues {
  const out: SetupValues = {};
  for (const [k, v] of Object.entries(setup)) {
    if (EVALUATE_SETUP_KEY_SET.has(k) && typeof v === 'number' && Number.isFinite(v)) {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Strict whitelist filter for `dados` inside POST/PUT /api/v1/garage/setups
 * Matches setupDadosSchema (.strict()) in src/modules/garage/schemas.js.
 */
export function filterSetupDados(
  setup: SetupValues,
  vehicle: VehicleSpec,
): Record<string, unknown> {
  const candidate: Record<string, unknown> = {
    ...setup,
    estiloPilotagem: vehicle.estiloPilotagem,
    usoUrbano: vehicle.usoUrbano,
    transmissao: vehicle.transmissao,
    posicaoMotor: vehicle.posicaoMotor,
    tipoPneu: vehicle.tipoPneu,
    peso: vehicle.peso,
    potencia: vehicle.potencia,
    unidadePotencia: vehicle.unidadePotencia,
    torque: vehicle.torque,
    unidadeTorque: vehicle.unidadeTorque,
    cilindrada: vehicle.cilindrada,
    pesoDianteira: vehicle.pesoDianteira,
    velocidadeMaxima: vehicle.velocidadeMaxima,
    acel0a97: vehicle.acel0a97,
    acel0a161: vehicle.acel0a161,
    gLateral: vehicle.gLateral,
    marchas: setup.marchas ?? vehicle.marchas,
    rpmLimite: setup.rpmLimite ?? vehicle.rpmLimite,
  };

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(candidate)) {
    if (!SETUP_DADOS_WHITELIST.has(k)) continue;
    if (v === undefined || v === null || v === '') continue;
    if (typeof v === 'number' && !Number.isFinite(v)) continue;
    out[k] = v;
  }
  return out;
}

export function resolveFieldBounds(
  field: TunerFieldMeta,
  limites: LimitesMap,
): { min: number; max: number } {
  if (typeof field.minFixo === 'number' && typeof field.maxFixo === 'number') {
    return { min: field.minFixo, max: field.maxFixo };
  }
  const minVal =
    (field.minKey && limites[field.minKey]) ??
    (field.minFallback && limites[field.minFallback]) ??
    (field.minKey && DEFAULT_LIMITS_FALLBACK[field.minKey]) ??
    (field.minFallback && DEFAULT_LIMITS_FALLBACK[field.minFallback]) ??
    0;
  const maxVal =
    (field.maxKey && limites[field.maxKey]) ??
    (field.maxFallback && limites[field.maxFallback]) ??
    (field.maxKey && DEFAULT_LIMITS_FALLBACK[field.maxKey]) ??
    (field.maxFallback && DEFAULT_LIMITS_FALLBACK[field.maxFallback]) ??
    100;
  return { min: Number(minVal), max: Number(maxVal) };
}

/**
 * Maps a catalog car detail (either pg_core or fallback_static) into VehicleSpec + LimitesMap.
 */
export function mapCatalogCarToVehicleAndLimits(
  car: CatalogCarDetail,
  currentEstilo: CanonicalEstilo,
  currentUsoUrbano: boolean,
): { vehicle: VehicleSpec; limites: LimitesMap } {
  const clamp = (val: number, min: number, max: number) =>
    Math.min(max, Math.max(min, val));

  const hasYear = Boolean(car.year && car.displayName.includes(String(car.year)));
  const hasMake = Boolean(
    car.make && car.displayName.toLowerCase().startsWith(car.make.toLowerCase()),
  );
  const nameWithMake =
    car.make && !hasMake ? `${car.make} ${car.displayName}` : car.displayName;
  const fullName =
    car.year && !hasYear ? `${car.year} ${nameWithMake}` : nameWithMake;

  const rawPowerKw =
    (car.specs?.stockEnginePowerKw && Number(car.specs.stockEnginePowerKw)) ||
    (car.stockEngine?.kw && Number(car.stockEngine.kw)) ||
    DEFAULT_VEHICLE.potencia;

  const rawTorqueNm =
    (car.specs?.stockEngineTorqueNm && Number(car.specs.stockEngineTorqueNm)) ||
    (car.stockEngine?.torqueNm && Number(car.stockEngine.torqueNm)) ||
    DEFAULT_VEHICLE.torque;

  const peso =
    car.curbWeightKg && Number(car.curbWeightKg) >= 200
      ? Math.round(clamp(Number(car.curbWeightKg), 200, 6000))
      : DEFAULT_VEHICLE.peso;

  let pesoDianteira = DEFAULT_VEHICLE.pesoDianteira;
  if (typeof car.weightDistFront === 'number' && Number.isFinite(car.weightDistFront)) {
    const pct =
      car.weightDistFront <= 1
        ? Math.round(car.weightDistFront * 1000) / 10
        : Math.round(car.weightDistFront * 10) / 10;
    pesoDianteira = clamp(pct, 10, 90);
  }

  const velMax =
    car.specs?.topSpeedMph && Number(car.specs.topSpeedMph) > 30
      ? Math.round(clamp(Number(car.specs.topSpeedMph) * 1.60934, 50, 700))
      : DEFAULT_VEHICLE.velocidadeMaxima;

  const dispCandidate =
    car.specs?.displacementL && Number(car.specs.displacementL) >= 0.1 && Number(car.specs.displacementL) <= 20
      ? Number(car.specs.displacementL)
      : car.stockEngine?.dispL && Number(car.stockEngine.dispL) >= 0.1 && Number(car.stockEngine.dispL) <= 20
        ? Number(car.stockEngine.dispL)
        : DEFAULT_VEHICLE.cilindrada;

  const latGCandidate = car.specs?.latG60 ?? car.specs?.latG120;
  const gLateral =
    typeof latGCandidate === 'number' && Number.isFinite(latGCandidate) && latGCandidate >= 0.2 && latGCandidate <= 5
      ? Math.round(latGCandidate * 100) / 100
      : DEFAULT_VEHICLE.gLateral;

  const rpmLimite =
    typeof car.specs?.redlineRpm === 'number' && Number.isFinite(car.specs.redlineRpm) && car.specs.redlineRpm >= 1000 && car.specs.redlineRpm <= 12000
      ? Math.round(car.specs.redlineRpm)
      : DEFAULT_VEHICLE.rpmLimite;

  const vehicle: VehicleSpec = {
    nomeCarro: fullName.trim().slice(0, 160),
    potencia: Math.round(clamp(rawPowerKw, 1, 5000) * 10) / 10,
    unidadePotencia: 'kW',
    torque: Math.round(clamp(rawTorqueNm, 1, 10000) * 10) / 10,
    unidadeTorque: 'Nm',
    peso,
    pesoDianteira,
    cilindrada: dispCandidate,
    transmissao: normalizeDrivetrain(car.drivetrain),
    posicaoMotor: car.specs?.enginePosition
      ? normalizeEnginePosition(car.specs.enginePosition)
      : DEFAULT_VEHICLE.posicaoMotor,
    velocidadeMaxima: velMax,
    acel0a97:
      car.specs?.time0to60Sec && Number(car.specs.time0to60Sec) >= 0.3
        ? Math.round(clamp(Number(car.specs.time0to60Sec), 0.3, 30) * 100) / 100
        : DEFAULT_VEHICLE.acel0a97,
    acel0a161:
      car.specs?.time0to100Sec && Number(car.specs.time0to100Sec) >= 0.5
        ? Math.round(clamp(Number(car.specs.time0to100Sec), 0.5, 60) * 100) / 100
        : DEFAULT_VEHICLE.acel0a161,
    gLateral,
    tipoPneu: DEFAULT_VEHICLE.tipoPneu,
    estiloPilotagem: currentEstilo,
    usoUrbano: currentUsoUrbano,
    marchas: car.numGears && car.numGears > 0 ? Math.round(clamp(car.numGears, 1, 10)) : DEFAULT_VEHICLE.marchas,
    rpmLimite,
  };

  const limites: LimitesMap = { ...DEFAULT_LIMITS_FALLBACK };
  if (car.tuningBounds && typeof car.tuningBounds === 'object') {
    const tb = car.tuningBounds as Record<string, unknown>;
    const num = (k: string): number | null => {
      const raw = tb[k];
      if (raw === null || raw === undefined || raw === '') return null;
      const v = Number(raw);
      return Number.isFinite(v) ? v : null;
    };
    const assign = (targetKey: string, sourceKeys: string[], transform?: (v: number) => number) => {
      for (const sk of sourceKeys) {
        const val = num(sk);
        if (val !== null) {
          limites[targetKey] = transform ? transform(val) : val;
          return;
        }
      }
    };
    const assignRideHeight = (targetKey: string, mmKey: string, fallbackKeys: string[]) => {
      const mm = num(mmKey);
      if (mm !== null && mm > 0) {
        limites[targetKey] = Math.round((mm / 10) * 10) / 10;
        return;
      }
      assign(targetKey, fallbackKeys);
    };

    assign('molaDiantMin', ['spring_front_min_nmm', 'front_spring_min_n_mm', 'molaDiantMin']);
    assign('molaDiantMax', ['spring_front_max_nmm', 'front_spring_max_n_mm', 'molaDiantMax']);
    assign('molaTrasMin', ['spring_rear_min_nmm', 'rear_spring_min_n_mm', 'molaTrasMin']);
    assign('molaTrasMax', ['spring_rear_max_nmm', 'rear_spring_max_n_mm', 'molaTrasMax']);

    assignRideHeight('alturaDiantMin', 'ride_height_front_min_mm', ['front_ride_height_min_cm', 'alturaDiantMin']);
    assignRideHeight('alturaDiantMax', 'ride_height_front_max_mm', ['front_ride_height_max_cm', 'alturaDiantMax']);
    assignRideHeight('alturaTrasMin', 'ride_height_rear_min_mm', ['rear_ride_height_min_cm', 'alturaTrasMin']);
    assignRideHeight('alturaTrasMax', 'ride_height_rear_max_mm', ['rear_ride_height_max_cm', 'alturaTrasMax']);

    assign('arbDiantMin', ['arb_front_min', 'arbDiantMin']);
    assign('arbDiantMax', ['arb_front_max', 'arbDiantMax']);
    assign('arbTrasMin', ['arb_rear_min', 'arbTrasMin']);
    assign('arbTrasMax', ['arb_rear_max', 'arbTrasMax']);

    const aeroFrontMax = num('aero_front_max_kg');
    if (aeroFrontMax !== null && aeroFrontMax > 0) {
      limites.aeroDiantMax = aeroFrontMax;
      limites.aeroDiantMin = Math.min(limites.aeroDiantMin, Math.round(aeroFrontMax * 0.4));
    } else {
      assign('aeroDiantMin', ['front_aero_min_kgf', 'aeroDiantMin']);
      assign('aeroDiantMax', ['front_aero_max_kgf', 'aeroDiantMax']);
    }

    const aeroRearMax = num('aero_rear_max_kg');
    if (aeroRearMax !== null && aeroRearMax > 0) {
      limites.aeroTrasMax = aeroRearMax;
      limites.aeroTrasMin = Math.min(limites.aeroTrasMin, Math.round(aeroRearMax * 0.4));
    } else {
      assign('aeroTrasMin', ['rear_aero_min_kgf', 'aeroTrasMin']);
      assign('aeroTrasMax', ['rear_aero_max_kgf', 'aeroTrasMax']);
    }
  }

  return { vehicle, limites };
}

export function mapGarageCarToVehicle(car: GarageCar): VehicleSpec {
  return {
    nomeCarro: car.nome || DEFAULT_VEHICLE.nomeCarro,
    potencia: Number(car.potencia) || DEFAULT_VEHICLE.potencia,
    unidadePotencia: car.unidadePotencia || 'kW',
    torque: Number(car.torque) || DEFAULT_VEHICLE.torque,
    unidadeTorque: car.unidadeTorque || 'Nm',
    peso: Number(car.peso) || DEFAULT_VEHICLE.peso,
    pesoDianteira: Number(car.pesoDianteira) || DEFAULT_VEHICLE.pesoDianteira,
    cilindrada:
      typeof car.cilindrada === 'number' && Number.isFinite(car.cilindrada)
        ? car.cilindrada
        : DEFAULT_VEHICLE.cilindrada,
    transmissao: normalizeDrivetrain(car.transmissao),
    posicaoMotor: normalizeEnginePosition(car.posicaoMotor),
    velocidadeMaxima: Number(car.velocidadeMaxima) || DEFAULT_VEHICLE.velocidadeMaxima,
    acel0a97:
      typeof car.acel0a97 === 'number' && Number.isFinite(car.acel0a97)
        ? car.acel0a97
        : DEFAULT_VEHICLE.acel0a97,
    acel0a161:
      typeof car.acel0a161 === 'number' && Number.isFinite(car.acel0a161)
        ? car.acel0a161
        : DEFAULT_VEHICLE.acel0a161,
    gLateral:
      typeof car.gLateral === 'number' && Number.isFinite(car.gLateral)
        ? car.gLateral
        : DEFAULT_VEHICLE.gLateral,
    tipoPneu: normalizeCanonicalComposto(car.tipoPneu),
    estiloPilotagem: normalizeCanonicalEstilo(car.estiloPilotagem),
    usoUrbano: Boolean(car.usoUrbano),
    marchas: DEFAULT_VEHICLE.marchas,
    rpmLimite: DEFAULT_VEHICLE.rpmLimite,
  };
}
