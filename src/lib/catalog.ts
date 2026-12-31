import { createRequire } from 'node:module';
import path from 'node:path';

export interface CatalogEngine {
  id: string;
  nome: string;
  dispL: number;
  layout: string;
  cil: number;
  asp: string;
  hp: number;
  kw: number;
  torqueNm: number;
}

export interface CatalogCarSummary {
  id: number;
  slug: string;
  mediaName?: string | null;
  year: number | null;
  make: string | null;
  model?: string | null;
  displayName: string;
  pi: number | null;
  classLetter: string | null;
  carType?: string | null;
  drivetrain: string | null;
  curbWeightKg?: number | null;
  weightDistFront?: number | null;
  numGears?: number | null;
  hasFullPhysics: boolean;
}

export interface CatalogCarDetail extends CatalogCarSummary {
  country?: string | null;
  bucket?: string | null;
  stockEngine?: CatalogEngine | null;
  swaps?: CatalogEngine[];
  specs?: {
    wheelbaseM?: number | null;
    frontTrackM?: number | null;
    rearTrackM?: number | null;
    frontTireWidthMm?: number | null;
    frontTireAspect?: number | null;
    frontWheelDiameterIn?: number | null;
    rearTireWidthMm?: number | null;
    rearTireAspect?: number | null;
    rearWheelDiameterIn?: number | null;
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
  tuningBounds?: Record<string, number | string | boolean | null> | null;
}

export interface CatalogListResult {
  data: CatalogCarSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  meta: {
    source: 'pg_core' | 'fallback_static';
    cache: 'hit' | 'miss';
  };
}

export interface CatalogDetailResult {
  data: CatalogCarDetail;
  meta: {
    source: 'pg_core' | 'fallback_static';
    cache: 'hit' | 'miss';
  };
}

interface CatalogServiceModule {
  listCatalogCars: (filters: {
    page: number;
    limit: number;
    q?: string;
    make?: string;
    drivetrain?: string;
    class?: string;
  }) => Promise<CatalogListResult>;
  getCatalogCarBySlug: (slug: string) => Promise<CatalogDetailResult | null>;
}

let cachedService: CatalogServiceModule | null = null;

function getCatalogService(): CatalogServiceModule {
  if (!cachedService) {
    const req = createRequire(path.join(process.cwd(), 'package.json'));
    const modulePath = ['.', 'src', 'modules', 'catalog', 'service.js'].join('/');
    cachedService = req(modulePath) as CatalogServiceModule;
  }
  return cachedService;
}

export async function listCatalogCarsServer(filters: {
  page?: number;
  limit?: number;
  q?: string;
  make?: string;
  drivetrain?: string;
  class?: string;
}): Promise<CatalogListResult> {
  const service = getCatalogService();
  return service.listCatalogCars({
    page: Math.max(1, Number(filters.page) || 1),
    limit: Math.min(2000, Math.max(1, Number(filters.limit) || 24)),
    q: filters.q?.trim() || undefined,
    make: filters.make?.trim() || undefined,
    drivetrain: filters.drivetrain?.trim() || undefined,
    class: filters.class?.trim() || undefined,
  });
}

export async function getCatalogCarBySlugServer(
  slug: string,
): Promise<CatalogDetailResult | null> {
  const service = getCatalogService();
  return service.getCatalogCarBySlug(slug);
}
