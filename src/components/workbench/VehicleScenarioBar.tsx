'use client';

import { useId, useState } from 'react';
import {
  Calculator,
  Car,
  Download,
  Loader2,
  Printer,
  Save,
  Search,
  SlidersHorizontal,
  Warehouse,
} from 'lucide-react';
import {
  CANONICAL_COMPOSTOS,
  CANONICAL_ESTILOS,
  DRIVETRAINS,
  ENGINE_POSITIONS,
  POWER_UNITS,
  TORQUE_UNITS,
  workbenchFetch,
  type CanonicalComposto,
  type CanonicalEstilo,
  type CatalogCarDetail,
  type CatalogCarSummary,
  type Drivetrain,
  type EnginePosition,
  type GarageCar,
  type LimitesMap,
  type PowerUnit,
  type TorqueUnit,
  type VehicleSpec,
} from './types';

type SourceTab = 'catalog' | 'garage' | 'manual';

interface VehicleScenarioBarProps {
  vehicle: VehicleSpec;
  limites: LimitesMap;
  garageCars: GarageCar[];
  selectedGarageCarId: number | null;
  calculating: boolean;
  evaluating: boolean;
  hasSetup: boolean;
  editingSetupName: string | null;
  onVehicleChange: (next: VehicleSpec) => void;
  onLimitesChange: (next: LimitesMap) => void;
  onSelectCatalogCar: (car: CatalogCarDetail) => void;
  onSelectGarageCar: (car: GarageCar) => void;
  onCalculate: () => void;
  onOpenSaveModal: () => void;
  onExportJson: () => void;
  onPrint: () => void;
}

const KEY_LIMIT_PAIRS: Array<{ label: string; minKey: string; maxKey: string; unit: string; step: number }> = [
  { label: 'Pressão Pneu Diant.', minKey: 'pneuDiantMin', maxKey: 'pneuDiantMax', unit: 'bar', step: 0.05 },
  { label: 'Pressão Pneu Tras.', minKey: 'pneuTrasMin', maxKey: 'pneuTrasMax', unit: 'bar', step: 0.05 },
  { label: 'Mola Dianteira', minKey: 'molaDiantMin', maxKey: 'molaDiantMax', unit: 'N/mm', step: 0.5 },
  { label: 'Mola Traseira', minKey: 'molaTrasMin', maxKey: 'molaTrasMax', unit: 'N/mm', step: 0.5 },
  { label: 'Altura Dianteira', minKey: 'alturaDiantMin', maxKey: 'alturaDiantMax', unit: 'cm', step: 0.1 },
  { label: 'Altura Traseira', minKey: 'alturaTrasMin', maxKey: 'alturaTrasMax', unit: 'cm', step: 0.1 },
  { label: 'Aero Dianteira', minKey: 'aeroDiantMin', maxKey: 'aeroDiantMax', unit: 'kgf', step: 1 },
  { label: 'Aero Traseira', minKey: 'aeroTrasMin', maxKey: 'aeroTrasMax', unit: 'kgf', step: 1 },
  { label: 'ARB Dianteira', minKey: 'arbDiantMin', maxKey: 'arbDiantMax', unit: 'escala', step: 1 },
  { label: 'ARB Traseira', minKey: 'arbTrasMin', maxKey: 'arbTrasMax', unit: 'escala', step: 1 },
];

export default function VehicleScenarioBar({
  vehicle,
  limites,
  garageCars,
  selectedGarageCarId,
  calculating,
  evaluating,
  hasSetup,
  editingSetupName,
  onVehicleChange,
  onLimitesChange,
  onSelectCatalogCar,
  onSelectGarageCar,
  onCalculate,
  onOpenSaveModal,
  onExportJson,
  onPrint,
}: VehicleScenarioBarProps) {
  const uid = useId();
  const [sourceTab, setSourceTab] = useState<SourceTab>('catalog');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogResults, setCatalogResults] = useState<CatalogCarSummary[]>([]);
  const [searchingCatalog, setSearchingCatalog] = useState(false);
  const [loadingCarSlug, setLoadingCarSlug] = useState<string | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  async function handleCatalogSearch(e: React.FormEvent) {
    e.preventDefault();
    setCatalogError(null);
    setSearchingCatalog(true);
    try {
      const qs = new URLSearchParams({ limit: '8', page: '1' });
      if (catalogQuery.trim()) qs.set('q', catalogQuery.trim());
      const res = await workbenchFetch<{ ok: boolean; data: CatalogCarSummary[] }>(
        `/api/v1/catalog/cars?${qs.toString()}`,
      );
      setCatalogResults(res.data || []);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Falha ao buscar no catálogo.');
    } finally {
      setSearchingCatalog(false);
    }
  }

  async function handlePickCatalogCar(slug: string) {
    setCatalogError(null);
    setLoadingCarSlug(slug);
    try {
      const res = await workbenchFetch<{ ok: boolean; data: CatalogCarDetail }>(
        `/api/v1/catalog/cars/${encodeURIComponent(slug)}`,
      );
      if (res.data) {
        onSelectCatalogCar(res.data);
      }
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Falha ao carregar ficha do veículo.');
    } finally {
      setLoadingCarSlug(null);
    }
  }

  function updateNumberField(key: keyof VehicleSpec, raw: string) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    onVehicleChange({ ...vehicle, [key]: n });
  }

  return (
    <section
      aria-labelledby={`${uid}-heading`}
      className="rounded-xl border border-border bg-card p-5 text-card-foreground space-y-5"
    >
      {/* Top summary & primary action toolbar */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <h2 id={`${uid}-heading`} className="text-lg font-semibold text-foreground">
            {vehicle.nomeCarro || 'Veículo sem nome'}
          </h2>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground">
            <span>{vehicle.transmissao}</span>
            <span>·</span>
            <span>Motor {vehicle.posicaoMotor}</span>
            <span>·</span>
            <span>
              {vehicle.potencia} {vehicle.unidadePotencia}
            </span>
            <span>·</span>
            <span>
              {vehicle.torque} {vehicle.unidadeTorque}
            </span>
            <span>·</span>
            <span>{vehicle.peso} kg ({vehicle.pesoDianteira}% D)</span>
            <span>·</span>
            <span>{vehicle.velocidadeMaxima} km/h</span>
          </p>
          {editingSetupName ? (
            <p className="text-xs text-primary-accessible">
              Editando setup salvo: <strong className="font-semibold">{editingSetupName}</strong>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2" data-print-hide="true">
          <button
            type="button"
            onClick={onCalculate}
            disabled={calculating}
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {calculating ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Calculator className="size-4" aria-hidden="true" />
            )}
            <span>{calculating ? 'Calculando...' : 'Calcular Tunagem'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSaveModal}
            disabled={!hasSetup}
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-input-border bg-background px-3.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
          >
            <Save className="size-4" aria-hidden="true" />
            <span>Salvar na Garagem</span>
          </button>

          <button
            type="button"
            onClick={onExportJson}
            disabled={!hasSetup}
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-input-border bg-background px-3.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
          >
            <Download className="size-4" aria-hidden="true" />
            <span>Exportar JSON</span>
          </button>

          <button
            type="button"
            onClick={onPrint}
            disabled={!hasSetup}
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-input-border bg-background px-3.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
          >
            <Printer className="size-4" aria-hidden="true" />
            <span>Imprimir Ficha / PDF</span>
          </button>
        </div>
      </div>

      {/* Scenario & Tire Compound Row */}
      <div className="grid gap-4 sm:grid-cols-3" data-print-hide="true">
        <div>
          <label
            htmlFor={`${uid}-estilo`}
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            Estilo de Pilotagem / Cenário
          </label>
          <select
            id={`${uid}-estilo`}
            value={vehicle.estiloPilotagem}
            onChange={(e) => {
              const nextEstilo = e.target.value as CanonicalEstilo;
              onVehicleChange({
                ...vehicle,
                estiloPilotagem: nextEstilo,
                usoUrbano: nextEstilo === 'Circuito e Rua' ? true : vehicle.usoUrbano,
              });
            }}
            className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {CANONICAL_ESTILOS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`${uid}-pneu`}
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            Composto de Pneu
          </label>
          <select
            id={`${uid}-pneu`}
            value={vehicle.tipoPneu}
            onChange={(e) =>
              onVehicleChange({
                ...vehicle,
                tipoPneu: e.target.value as CanonicalComposto,
              })
            }
            className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {CANONICAL_COMPOSTOS.map((comp) => (
              <option key={comp} value={comp}>
                {comp}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end">
          <label
            htmlFor={`${uid}-urbano`}
            className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
          >
            <span>Uso Urbano (asfalto irregular)</span>
            <input
              id={`${uid}-urbano`}
              type="checkbox"
              checked={vehicle.usoUrbano}
              onChange={(e) =>
                onVehicleChange({ ...vehicle, usoUrbano: e.target.checked })
              }
              className="size-4 accent-primary"
            />
          </label>
        </div>
      </div>

      {/* Source Switcher (Catalog / Garage / Manual) */}
      <div className="space-y-4 border-t border-border pt-4" data-print-hide="true">
        <div
          role="tablist"
          aria-label="Origem dos dados do veículo"
          className="flex flex-wrap items-center gap-2"
          onKeyDown={(e) => {
            const order = ['catalog', 'garage', 'manual'] as const;
            const idx = order.indexOf(sourceTab);
            let next = -1;
            if (e.key === 'ArrowRight') next = (idx + 1) % order.length;
            else if (e.key === 'ArrowLeft') next = (idx - 1 + order.length) % order.length;
            else if (e.key === 'Home') next = 0;
            else if (e.key === 'End') next = order.length - 1;
            if (next < 0) return;
            e.preventDefault();
            setSourceTab(order[next]);
            document.getElementById(`${uid}-tab-${order[next]}`)?.focus();
          }}
        >
          {(
            [
              { key: 'catalog', label: 'Catálogo Público', Icon: Car },
              { key: 'garage', label: `Minha Garagem (${garageCars.length})`, Icon: Warehouse },
              { key: 'manual', label: 'Ficha & Limites Manuais', Icon: SlidersHorizontal },
            ] as const
          ).map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`${uid}-tab-${key}`}
              aria-selected={sourceTab === key}
              aria-controls={`${uid}-panel-${key}`}
              tabIndex={sourceTab === key ? 0 : -1}
              onClick={() => setSourceTab(key)}
              className={`inline-flex min-h-10 items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors ${
                sourceTab === key
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-input-border bg-background text-foreground hover:bg-muted'
              }`}
            >
              <Icon className="size-4" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}

          {evaluating ? (
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              Reavaliando telemetria...
            </span>
          ) : null}
        </div>

        {/* Tab 1: Catalog Search */}
        {sourceTab === 'catalog' ? (
          <div className="space-y-3" role="tabpanel" id={`${uid}-panel-catalog`} aria-labelledby={`${uid}-tab-catalog`}>
            <form onSubmit={handleCatalogSearch} className="flex flex-wrap gap-2">
              <div className="min-w-56 flex-1">
                <label htmlFor={`${uid}-cat-q`} className="visually-hidden">
                  Buscar veículo no catálogo público
                </label>
                <input
                  id={`${uid}-cat-q`}
                  type="search"
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                  placeholder="Buscar por marca ou modelo (ex: Porsche, Skyline, Ferrari)..."
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>
              <button
                type="submit"
                disabled={searchingCatalog}
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-input-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60"
              >
                {searchingCatalog ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="size-4" aria-hidden="true" />
                )}
                <span>Buscar</span>
              </button>
            </form>

            {catalogError ? (
              <p role="alert" className="text-xs text-destructive">
                {catalogError}
              </p>
            ) : null}

            {catalogResults.length > 0 ? (
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {catalogResults.map((car) => (
                  <li key={car.slug}>
                    <button
                      type="button"
                      disabled={loadingCarSlug === car.slug}
                      onClick={() => handlePickCatalogCar(car.slug)}
                      className="flex w-full flex-col items-start gap-1 rounded-lg border border-border bg-background p-3 text-left transition-colors hover:border-primary-accessible hover:bg-muted disabled:opacity-60"
                    >
                      <span className="line-clamp-1 text-sm font-medium text-foreground">
                        {car.displayName}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {car.classLetter ? `${car.classLetter} ${car.pi ?? ''}` : 'Catálogo'}{' '}
                        {car.drivetrain ? `· ${car.drivetrain}` : ''}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {/* Tab 2: Saved Garage Car */}
        {sourceTab === 'garage' ? (
          <div className="space-y-3" role="tabpanel" id={`${uid}-panel-garage`} aria-labelledby={`${uid}-tab-garage`}>
            {garageCars.length === 0 ? (
              <p className="rounded-lg border border-border bg-background p-4 text-sm text-muted-foreground">
                Você ainda não possui carros salvos na sua garagem. Carregue um carro do catálogo ou
                preencha a ficha manual e clique em &ldquo;Salvar na Garagem&rdquo;.
              </p>
            ) : (
              <div className="max-w-md">
                <label
                  htmlFor={`${uid}-garage-car`}
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Selecionar carro salvo
                </label>
                <select
                  id={`${uid}-garage-car`}
                  value={selectedGarageCarId ?? ''}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    const found = garageCars.find((c) => c.id === id);
                    if (found) onSelectGarageCar(found);
                  }}
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">-- Escolha um carro da garagem --</option>
                  {garageCars.map((car) => (
                    <option key={car.id} value={car.id}>
                      {car.nome} ({car.transmissao || 'RWD'} · {car.peso || '—'} kg)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        ) : null}

        {/* Tab 3: Manual Spec & Limits Editor */}
        {sourceTab === 'manual' ? (
          <div className="space-y-4" role="tabpanel" id={`${uid}-panel-manual`} aria-labelledby={`${uid}-tab-manual`}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label htmlFor={`${uid}-nome`} className="mb-1 block text-xs font-medium text-muted-foreground">
                  Nome do Veículo
                </label>
                <input
                  id={`${uid}-nome`}
                  type="text"
                  maxLength={160}
                  value={vehicle.nomeCarro}
                  onChange={(e) => onVehicleChange({ ...vehicle, nomeCarro: e.target.value })}
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div>
                <label htmlFor={`${uid}-trans`} className="mb-1 block text-xs font-medium text-muted-foreground">
                  Tração
                </label>
                <select
                  id={`${uid}-trans`}
                  value={vehicle.transmissao}
                  onChange={(e) =>
                    onVehicleChange({ ...vehicle, transmissao: e.target.value as Drivetrain })
                  }
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  {DRIVETRAINS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor={`${uid}-pos`} className="mb-1 block text-xs font-medium text-muted-foreground">
                  Posição do Motor
                </label>
                <select
                  id={`${uid}-pos`}
                  value={vehicle.posicaoMotor}
                  onChange={(e) =>
                    onVehicleChange({ ...vehicle, posicaoMotor: e.target.value as EnginePosition })
                  }
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  {ENGINE_POSITIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor={`${uid}-pot`} className="mb-1 block text-xs font-medium text-muted-foreground">
                  Potência
                </label>
                <div className="flex gap-1.5">
                  <input
                    id={`${uid}-pot`}
                    type="number"
                    min={10}
                    max={5000}
                    step={1}
                    value={vehicle.potencia}
                    onChange={(e) => updateNumberField('potencia', e.target.value)}
                    className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 font-mono text-sm text-foreground"
                  />
                  <label htmlFor={`${uid}-pot-u`} className="visually-hidden">
                    Unidade de potência
                  </label>
                  <select
                    id={`${uid}-pot-u`}
                    value={vehicle.unidadePotencia}
                    onChange={(e) =>
                      onVehicleChange({ ...vehicle, unidadePotencia: e.target.value as PowerUnit })
                    }
                    className="min-h-10 rounded-md border border-input-border bg-background px-2 py-2 text-xs text-foreground"
                  >
                    {POWER_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor={`${uid}-torq`} className="mb-1 block text-xs font-medium text-muted-foreground">
                  Torque
                </label>
                <div className="flex gap-1.5">
                  <input
                    id={`${uid}-torq`}
                    type="number"
                    min={10}
                    max={10000}
                    step={1}
                    value={vehicle.torque}
                    onChange={(e) => updateNumberField('torque', e.target.value)}
                    className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 font-mono text-sm text-foreground"
                  />
                  <label htmlFor={`${uid}-torq-u`} className="visually-hidden">
                    Unidade de torque
                  </label>
                  <select
                    id={`${uid}-torq-u`}
                    value={vehicle.unidadeTorque}
                    onChange={(e) =>
                      onVehicleChange({ ...vehicle, unidadeTorque: e.target.value as TorqueUnit })
                    }
                    className="min-h-10 rounded-md border border-input-border bg-background px-2 py-2 text-xs text-foreground"
                  >
                    {TORQUE_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor={`${uid}-peso`} className="mb-1 block text-xs font-medium text-muted-foreground">
                  Peso Total (kg)
                </label>
                <input
                  id={`${uid}-peso`}
                  type="number"
                  min={200}
                  max={6000}
                  step={1}
                  value={vehicle.peso}
                  onChange={(e) => updateNumberField('peso', e.target.value)}
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 font-mono text-sm text-foreground"
                />
              </div>

              <div>
                <label htmlFor={`${uid}-pesoD`} className="mb-1 block text-xs font-medium text-muted-foreground">
                  Peso Dianteiro (%)
                </label>
                <input
                  id={`${uid}-pesoD`}
                  type="number"
                  min={10}
                  max={90}
                  step={0.5}
                  value={vehicle.pesoDianteira}
                  onChange={(e) => updateNumberField('pesoDianteira', e.target.value)}
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 font-mono text-sm text-foreground"
                />
              </div>

              <div>
                <label htmlFor={`${uid}-vmax`} className="mb-1 block text-xs font-medium text-muted-foreground">
                  Vel. Máxima (km/h)
                </label>
                <input
                  id={`${uid}-vmax`}
                  type="number"
                  min={50}
                  max={700}
                  step={1}
                  value={vehicle.velocidadeMaxima}
                  onChange={(e) => updateNumberField('velocidadeMaxima', e.target.value)}
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 font-mono text-sm text-foreground"
                />
              </div>

              <div>
                <label htmlFor={`${uid}-glat`} className="mb-1 block text-xs font-medium text-muted-foreground">
                  G Lateral
                </label>
                <input
                  id={`${uid}-glat`}
                  type="number"
                  min={0.2}
                  max={5}
                  step={0.05}
                  value={vehicle.gLateral ?? 1.2}
                  onChange={(e) => updateNumberField('gLateral', e.target.value)}
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 font-mono text-sm text-foreground"
                />
              </div>

              <div>
                <label htmlFor={`${uid}-cil`} className="mb-1 block text-xs font-medium text-muted-foreground">
                  Cilindrada (L)
                </label>
                <input
                  id={`${uid}-cil`}
                  type="number"
                  min={0.1}
                  max={20}
                  step={0.1}
                  value={vehicle.cilindrada ?? 3.0}
                  onChange={(e) => updateNumberField('cilindrada', e.target.value)}
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 font-mono text-sm text-foreground"
                />
              </div>

              <div>
                <label htmlFor={`${uid}-acel`} className="mb-1 block text-xs font-medium text-muted-foreground">
                  0–97 km/h (s)
                </label>
                <input
                  id={`${uid}-acel`}
                  type="number"
                  min={0.3}
                  max={30}
                  step={0.1}
                  value={vehicle.acel0a97 ?? 3.2}
                  onChange={(e) => updateNumberField('acel0a97', e.target.value)}
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 font-mono text-sm text-foreground"
                />
              </div>
            </div>

            <details className="rounded-lg border border-border bg-background p-3">
              <summary className="cursor-pointer text-xs font-semibold text-foreground">
                Limites mínimos e máximos do carro (opcional)
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {KEY_LIMIT_PAIRS.map((pair) => (
                  <div key={pair.minKey} className="space-y-1">
                    <span className="block text-xs text-muted-foreground">
                      {pair.label} ({pair.unit})
                    </span>
                    <div className="flex items-center gap-2">
                      <label htmlFor={`${uid}-${pair.minKey}`} className="visually-hidden">
                        {pair.label} mínimo
                      </label>
                      <input
                        id={`${uid}-${pair.minKey}`}
                        type="number"
                        step={pair.step}
                        value={limites[pair.minKey] ?? ''}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v)) {
                            onLimitesChange({ ...limites, [pair.minKey]: v });
                          }
                        }}
                        aria-label={`${pair.label} mínimo`}
                        className="min-h-9 w-full rounded-md border border-input-border bg-card px-2 py-1 font-mono text-xs text-foreground"
                      />
                      <span className="text-xs text-muted-foreground">a</span>
                      <label htmlFor={`${uid}-${pair.maxKey}`} className="visually-hidden">
                        {pair.label} máximo
                      </label>
                      <input
                        id={`${uid}-${pair.maxKey}`}
                        type="number"
                        step={pair.step}
                        value={limites[pair.maxKey] ?? ''}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v)) {
                            onLimitesChange({ ...limites, [pair.maxKey]: v });
                          }
                        }}
                        aria-label={`${pair.label} máximo`}
                        className="min-h-9 w-full rounded-md border border-input-border bg-card px-2 py-1 font-mono text-xs text-foreground"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </details>
          </div>
        ) : null}
      </div>
    </section>
  );
}
