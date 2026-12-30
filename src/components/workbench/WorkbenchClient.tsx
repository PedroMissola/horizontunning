'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Gauge, Shield, Warehouse } from 'lucide-react';
import AiAgentPanel from './AiAgentPanel';
import DiagnosticsAndMemory from './DiagnosticsAndMemory';
import ParameterGrid from './ParameterGrid';
import SaveSetupModal from './SaveSetupModal';
import VehicleScenarioBar from './VehicleScenarioBar';
import {
  ApiRequestError,
  DEFAULT_LIMITS_FALLBACK,
  DEFAULT_VEHICLE,
  EVALUATE_SETUP_KEY_SET,
  buildEvaluateVehiclePayload,
  buildPipelineVehiclePayload,
  filterEvaluateSetup,
  filterValidLimits,
  mapCatalogCarToVehicleAndLimits,
  mapGarageCarToVehicle,
  normalizeCanonicalComposto,
  normalizeCanonicalEstilo,
  normalizeDrivetrain,
  normalizeEnginePosition,
  workbenchFetch,
  type CatalogCarDetail,
  type EvaluateResponse,
  type GarageCar,
  type GarageSetupDetail,
  type LimitesMap,
  type LockMap,
  type PipelineResponse,
  type SetupValues,
  type TunerFieldMeta,
  type TunerGroup,
  type VehicleSpec,
  type WorkbenchUser,
} from './types';

const TelemetryCharts = dynamic(() => import('./TelemetryCharts'), {
  ssr: false,
  loading: () => (
    <section
      aria-label="Carregando gráficos de telemetria"
      className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground"
    >
      Carregando gráficos de telemetria em tempo real...
    </section>
  ),
});

interface WorkbenchClientProps {
  user: WorkbenchUser;
  initialCarSlug: string | null;
  initialSetupId: string | null;
}

export default function WorkbenchClient({
  user,
  initialCarSlug,
  initialSetupId,
}: WorkbenchClientProps) {
  const [grupos, setGrupos] = useState<TunerGroup[]>([]);
  const [campos, setCampos] = useState<TunerFieldMeta[]>([]);
  const [loadingFields, setLoadingFields] = useState(true);

  const [vehicle, setVehicle] = useState<VehicleSpec>(DEFAULT_VEHICLE);
  const [limites, setLimites] = useState<LimitesMap>({ ...DEFAULT_LIMITS_FALLBACK });
  const [setup, setSetup] = useState<SetupValues>({});
  const [previousValues, setPreviousValues] = useState<SetupValues>({});
  const [locks, setLocks] = useState<LockMap>({});

  const [garageCars, setGarageCars] = useState<GarageCar[]>([]);
  const [linkedCarId, setLinkedCarId] = useState<number | null>(null);
  const [editingSetupId, setEditingSetupId] = useState<number | null>(null);
  const [editingSetupName, setEditingSetupName] = useState<string | null>(null);

  const [calculating, setCalculating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<EvaluateResponse | null>(null);
  const [formulas, setFormulas] = useState<unknown>(null);
  const [pipelineDiagnostico, setPipelineDiagnostico] = useState<Record<string, unknown> | null>(
    null,
  );
  const [geradoPorIa, setGeradoPorIa] = useState(false);
  const [explicacaoIa, setExplicacaoIa] = useState('');

  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saveModalOpen, setSaveModalOpen] = useState(false);

  const evalDebounceRef = useRef<number | null>(null);
  const evalAbortRef = useRef<AbortController | null>(null);

  const runEvaluate = useCallback(
    async (
      targetVehicle: VehicleSpec,
      targetSetup: SetupValues,
      targetLimites: LimitesMap,
    ) => {
      if (evalAbortRef.current) {
        evalAbortRef.current.abort();
      }
      const controller = new AbortController();
      evalAbortRef.current = controller;
      setEvaluating(true);

      try {
        const res = await workbenchFetch<EvaluateResponse>('/api/v1/tuner/evaluate', {
          method: 'POST',
          signal: controller.signal,
          body: JSON.stringify({
            vehicle: buildEvaluateVehiclePayload(targetVehicle),
            setup: filterEvaluateSetup(targetSetup),
            limites: filterValidLimits(targetLimites),
          }),
        });
        setEvaluation(res);
        setErrorMessage(null);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (err instanceof ApiRequestError && err.status === 429) {
          setStatusMessage(
            'Limite de avaliações por minuto atingido (HTTP 429). Aguarde alguns segundos antes de continuar ajustando.',
          );
          return;
        }
        setErrorMessage(
          err instanceof Error ? err.message : 'Falha ao avaliar setup na API física.',
        );
      } finally {
        if (evalAbortRef.current === controller) {
          setEvaluating(false);
        }
      }
    },
    [],
  );

  const scheduleDebouncedEvaluate = useCallback(
    (nextVehicle: VehicleSpec, nextSetup: SetupValues, nextLimites: LimitesMap) => {
      if (evalDebounceRef.current !== null) {
        window.clearTimeout(evalDebounceRef.current);
      }
      evalDebounceRef.current = window.setTimeout(() => {
        void runEvaluate(nextVehicle, nextSetup, nextLimites);
      }, 250);
    },
    [runEvaluate],
  );

  const runPipeline = useCallback(
    async (
      targetVehicle: VehicleSpec,
      targetSetup: SetupValues,
      targetLocks: LockMap,
      targetLimites: LimitesMap,
      targetCampos: TunerFieldMeta[],
    ) => {
      setCalculating(true);
      setErrorMessage(null);
      setStatusMessage('Executando motor de física determinístico...');

      try {
        const fieldsPayload: Record<string, { enabled: boolean; currentValue?: number }> = {};
        for (const field of targetCampos) {
          const isLocked = field.computavel === false || Boolean(targetLocks[field.chave]);
          const current = targetSetup[field.chave];
          fieldsPayload[field.chave] = {
            enabled: !isLocked,
            ...(typeof current === 'number' && Number.isFinite(current)
              ? { currentValue: current }
              : {}),
          };
        }

        const res = await workbenchFetch<PipelineResponse>('/api/v1/tuner/pipeline', {
          method: 'POST',
          body: JSON.stringify({
            vehicle: buildPipelineVehiclePayload(targetVehicle),
            fields: fieldsPayload,
            limites: filterValidLimits(targetLimites),
          }),
        });

        const nextSetup: SetupValues = { ...targetSetup };
        for (const [k, v] of Object.entries(res.finalValues || {})) {
          if (typeof v === 'number' && Number.isFinite(v)) {
            if (!targetLocks[k]) {
              nextSetup[k] = v;
            }
          }
        }

        setPreviousValues({ ...targetSetup });
        setSetup(nextSetup);
        setFormulas(res.formulas ?? null);
        setPipelineDiagnostico(res.diagnostico ?? null);
        setGeradoPorIa(false);
        setStatusMessage(
          `Tunagem calculada para ${targetVehicle.nomeCarro}. Atualizando telemetria...`,
        );

        await runEvaluate(targetVehicle, nextSetup, targetLimites);
        setStatusMessage(`Tunagem calculada e avaliada com sucesso.`);
      } catch (err) {
        if (err instanceof ApiRequestError && err.status === 429) {
          setStatusMessage(
            'Limite de requisições do motor atingido (HTTP 429). Aguarde um instante.',
          );
        } else {
          setErrorMessage(
            err instanceof Error ? err.message : 'Erro ao executar o cálculo de tunagem.',
          );
        }
      } finally {
        setCalculating(false);
      }
    },
    [runEvaluate],
  );

  // Initial mount: load dynamic fields, garage cars, and optional ?setup= or ?car=
  useEffect(() => {
    let active = true;

    async function bootstrap() {
      let defaultEstilo = DEFAULT_VEHICLE.estiloPilotagem;
      if (!initialSetupId && typeof window !== 'undefined') {
        try {
          const storedStyle = window.localStorage.getItem('ht_default_driving_style');
          if (storedStyle) {
            defaultEstilo = normalizeCanonicalEstilo(storedStyle);
          }
        } catch {
          // ignore storage errors
        }
      }

      let loadedCampos: TunerFieldMeta[] = [];
      try {
        const [fieldsRes, carsRes] = await Promise.all([
          workbenchFetch<{ ok: boolean; data: { grupos: TunerGroup[]; campos: TunerFieldMeta[] } }>(
            '/api/v1/tuner/fields',
          ),
          workbenchFetch<{ ok: boolean; data: GarageCar[] }>('/api/v1/garage/cars').catch(() => ({
            ok: true,
            data: [] as GarageCar[],
          })),
        ]);

        if (!active) return;
        loadedCampos = fieldsRes.data?.campos || [];
        setGrupos(fieldsRes.data?.grupos || []);
        setCampos(loadedCampos);
        setGarageCars(carsRes.data || []);
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err instanceof Error ? err.message : 'Falha ao carregar metadados da bancada.',
        );
      } finally {
        if (active) setLoadingFields(false);
      }

      if (!active) return;

      // Case 1: Preload saved setup (?setup=<id>)
      if (initialSetupId) {
        const numericId = Number(initialSetupId);
        if (Number.isInteger(numericId) && numericId > 0) {
          try {
            const setupRes = await workbenchFetch<{ ok: boolean; data: GarageSetupDetail }>(
              `/api/v1/garage/setups/${numericId}`,
            );
            if (!active || !setupRes.data) return;

            const saved = setupRes.data;
            const dados = (saved.dados || {}) as Record<string, unknown>;
            let loadedVehicle: VehicleSpec = {
              ...DEFAULT_VEHICLE,
              nomeCarro: saved.nomeCarro || saved.nomeSetup || DEFAULT_VEHICLE.nomeCarro,
              estiloPilotagem: normalizeCanonicalEstilo(
                (dados.estiloPilotagem as string) || saved.estiloPilotagem,
              ),
              usoUrbano: Boolean(dados.usoUrbano),
              transmissao: normalizeDrivetrain(dados.transmissao as string),
              posicaoMotor: normalizeEnginePosition(dados.posicaoMotor as string),
              tipoPneu: normalizeCanonicalComposto(dados.tipoPneu as string),
              peso: Number(dados.peso) || DEFAULT_VEHICLE.peso,
              potencia: Number(dados.potencia) || DEFAULT_VEHICLE.potencia,
              torque: Number(dados.torque) || DEFAULT_VEHICLE.torque,
              pesoDianteira: Number(dados.pesoDianteira) || DEFAULT_VEHICLE.pesoDianteira,
              velocidadeMaxima: Number(dados.velocidadeMaxima) || DEFAULT_VEHICLE.velocidadeMaxima,
            };
            let loadedLimites: LimitesMap = { ...DEFAULT_LIMITS_FALLBACK };

            if (saved.carId) {
              try {
                const carRes = await workbenchFetch<{ ok: boolean; data: GarageCar }>(
                  `/api/v1/garage/cars/${saved.carId}`,
                );
                if (carRes.data) {
                  loadedVehicle = {
                    ...mapGarageCarToVehicle(carRes.data),
                    estiloPilotagem: normalizeCanonicalEstilo(
                      (dados.estiloPilotagem as string) ||
                        saved.estiloPilotagem ||
                        carRes.data.estiloPilotagem,
                    ),
                    usoUrbano:
                      typeof dados.usoUrbano === 'boolean'
                        ? dados.usoUrbano
                        : Boolean(carRes.data.usoUrbano),
                  };
                  if (carRes.data.limites) {
                    loadedLimites = { ...DEFAULT_LIMITS_FALLBACK, ...carRes.data.limites };
                  }
                }
              } catch {
                // fallback to dados specs
              }
            }

            const loadedSetup: SetupValues = {};
            for (const [k, v] of Object.entries(dados)) {
              if (EVALUATE_SETUP_KEY_SET.has(k) && typeof v === 'number' && Number.isFinite(v)) {
                loadedSetup[k] = v;
              }
            }

            if (!active) return;
            setVehicle(loadedVehicle);
            setLimites(loadedLimites);
            setSetup(loadedSetup);
            setPreviousValues(loadedSetup);
            setLinkedCarId(saved.carId ?? null);
            setEditingSetupId(saved.id);
            setEditingSetupName(saved.nomeSetup);
            setGeradoPorIa(Boolean(saved.geradoPorIa));
            setExplicacaoIa(saved.explicacaoIa || '');
            setStatusMessage(`Setup "${saved.nomeSetup}" carregado da garagem.`);

            await runEvaluate(loadedVehicle, loadedSetup, loadedLimites);
            return;
          } catch (err) {
            if (!active) return;
            setErrorMessage(
              err instanceof Error ? err.message : 'Não foi possível carregar o setup solicitado.',
            );
          }
        }
      }

      // Case 2: Preload catalog car (?car=<slug>)
      if (initialCarSlug) {
        try {
          const carRes = await workbenchFetch<{ ok: boolean; data: CatalogCarDetail }>(
            `/api/v1/catalog/cars/${encodeURIComponent(initialCarSlug)}`,
          );
          if (!active || !carRes.data) return;
          const mapped = mapCatalogCarToVehicleAndLimits(
            carRes.data,
            defaultEstilo,
            defaultEstilo === 'Circuito e Rua',
          );
          setVehicle(mapped.vehicle);
          setLimites(mapped.limites);
          setLinkedCarId(null);
          setStatusMessage(`Veículo "${mapped.vehicle.nomeCarro}" carregado do catálogo.`);
          await runPipeline(mapped.vehicle, {}, {}, mapped.limites, loadedCampos);
          return;
        } catch (err) {
          if (!active) return;
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar o veículo do catálogo.',
          );
        }
      }

      // Case 3: Default state with stored driving style preference
      const initialVehicle: VehicleSpec = {
        ...DEFAULT_VEHICLE,
        estiloPilotagem: defaultEstilo,
        usoUrbano: defaultEstilo === 'Circuito e Rua',
      };
      setVehicle(initialVehicle);
    }

    void bootstrap();

    return () => {
      active = false;
      if (evalDebounceRef.current !== null) {
        window.clearTimeout(evalDebounceRef.current);
      }
      if (evalAbortRef.current) {
        evalAbortRef.current.abort();
      }
    };
  }, [initialCarSlug, initialSetupId, runEvaluate, runPipeline]);

  function handleSelectCatalogCar(car: CatalogCarDetail) {
    const mapped = mapCatalogCarToVehicleAndLimits(
      car,
      vehicle.estiloPilotagem,
      vehicle.usoUrbano,
    );
    setVehicle(mapped.vehicle);
    setLimites(mapped.limites);
    setLinkedCarId(null);
    setEditingSetupId(null);
    setEditingSetupName(null);
    setStatusMessage(`Veículo "${mapped.vehicle.nomeCarro}" selecionado do catálogo.`);
    void runPipeline(mapped.vehicle, {}, {}, mapped.limites, campos);
  }

  function handleSelectGarageCar(car: GarageCar) {
    const mappedVehicle = mapGarageCarToVehicle(car);
    const mappedLimites = { ...DEFAULT_LIMITS_FALLBACK, ...(car.limites || {}) };
    setVehicle(mappedVehicle);
    setLimites(mappedLimites);
    setLinkedCarId(car.id);
    setEditingSetupId(null);
    setEditingSetupName(null);
    setStatusMessage(`Carro "${car.nome}" carregado da sua garagem.`);
    void runPipeline(mappedVehicle, {}, {}, mappedLimites, campos);
  }

  function handleParameterChange(chave: string, nextValue: number) {
    const nextSetup: SetupValues = { ...setup, [chave]: nextValue };
    setSetup(nextSetup);
    scheduleDebouncedEvaluate(vehicle, nextSetup, limites);
  }

  function handleToggleLock(chave: string) {
    setLocks((prev) => ({ ...prev, [chave]: !prev[chave] }));
  }

  function handleSetAllLocks(locked: boolean) {
    const next: LockMap = {};
    for (const c of campos) {
      if (c.computavel !== false) {
        next[c.chave] = locked;
      }
    }
    setLocks(next);
  }

  function handleApplyAiResult(result: PipelineResponse) {
    const nextSetup: SetupValues = { ...setup };
    for (const [k, v] of Object.entries(result.finalValues || {})) {
      if (typeof v === 'number' && Number.isFinite(v) && !locks[k]) {
        nextSetup[k] = v;
      }
    }
    setPreviousValues({ ...setup });
    setSetup(nextSetup);
    setGeradoPorIa(true);
    setExplicacaoIa(result.summary || 'Refinado pelo Agente IA.');
    if (result.formulas) setFormulas(result.formulas);
    if (result.diagnostico) setPipelineDiagnostico(result.diagnostico);
    setStatusMessage('Refinamento do Agente IA aplicado na bancada. Reavaliando telemetria...');
    void runEvaluate(vehicle, nextSetup, limites);
  }

  function handleExportJson() {
    const payload = {
      exportadoEm: new Date().toISOString(),
      veiculo: vehicle,
      limites,
      setup,
      score: evaluation?.score ?? null,
      alertas: evaluation?.alertas ?? [],
      geradoPorIa,
      explicacaoIa: explicacaoIa || null,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const safeName = (vehicle.nomeCarro || 'setup')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 60);
    const a = document.createElement('a');
    a.href = url;
    a.download = `horizontunning_${safeName || 'setup'}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMessage('Arquivo JSON do setup exportado com sucesso.');
  }

  function handlePrint() {
    window.print();
  }

  const hasSetup = Object.keys(setup).length > 0;
  const mergedDiagnostico = evaluation?.diagnostico ?? pipelineDiagnostico;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      {/* Print-only clean report header */}
      <div className="hidden border-b border-border pb-4 print:block">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Horizon Tunning — Ficha de Tunagem
            </h1>
            <p className="text-sm text-muted-foreground">
              {vehicle.nomeCarro} · {vehicle.estiloPilotagem} · Pneu {vehicle.tipoPneu}
            </p>
          </div>
          <div className="text-right font-mono text-xs text-muted-foreground">
            {evaluation ? (
              <p className="text-base font-bold text-foreground">
                Score: {Math.round(evaluation.score.geral)}/100
              </p>
            ) : null}
            <p>{new Date().toLocaleDateString('pt-BR')}</p>
          </div>
        </div>
      </div>

      {/* Screen header */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4"
        data-print-hide="true"
      >
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            <Gauge className="size-7 text-primary-accessible" aria-hidden="true" />
            <span>Bancada de Tunagem</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Motor físico determinístico e telemetria em tempo real para{' '}
            <strong className="text-foreground">{user.name}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user.role === 'admin' ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
              <Shield className="size-3.5" aria-hidden="true" />
              Admin
            </span>
          ) : null}
          <Link
            href="/garage"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-input-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            <Warehouse className="size-3.5" aria-hidden="true" />
            <span>Minha Garagem</span>
          </Link>
        </div>
      </div>

      {/* Live status & error feedback regions */}
      <div aria-live="polite" role="status" className="sr-only">
        {statusMessage}
      </div>
      {statusMessage ? (
        <div
          data-print-hide="true"
          className="rounded-lg border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground"
        >
          {statusMessage}
        </div>
      ) : null}
      {errorMessage ? (
        <div
          role="alert"
          data-print-hide="true"
          className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      {/* Vehicle & Scenario Selector */}
      <VehicleScenarioBar
        vehicle={vehicle}
        limites={limites}
        garageCars={garageCars}
        selectedGarageCarId={linkedCarId}
        calculating={calculating}
        evaluating={evaluating}
        hasSetup={hasSetup}
        editingSetupName={editingSetupName}
        onVehicleChange={(next) => {
          setVehicle(next);
          if (hasSetup) {
            scheduleDebouncedEvaluate(next, setup, limites);
          }
        }}
        onLimitesChange={(next) => {
          setLimites(next);
          if (hasSetup) {
            scheduleDebouncedEvaluate(vehicle, setup, next);
          }
        }}
        onSelectCatalogCar={handleSelectCatalogCar}
        onSelectGarageCar={handleSelectGarageCar}
        onCalculate={() => void runPipeline(vehicle, setup, locks, limites, campos)}
        onOpenSaveModal={() => setSaveModalOpen(true)}
        onExportJson={handleExportJson}
        onPrint={handlePrint}
      />

      {/* Real-Time Telemetry Charts (ssr: false) */}
      <TelemetryCharts evaluation={evaluation} evaluating={evaluating} />

      {/* Admin-Only AI Agent Panel — STRICTLY rendered when user.role === 'admin' */}
      {user.role === 'admin' ? (
        <AiAgentPanel
          vehicle={vehicle}
          setup={setup}
          locks={locks}
          limites={limites}
          campos={campos}
          onApplyAiResult={handleApplyAiResult}
        />
      ) : null}

      {/* Dynamic 26-Parameter Grid */}
      <ParameterGrid
        grupos={grupos}
        campos={campos}
        values={setup}
        previousValues={previousValues}
        locks={locks}
        limites={limites}
        loadingFields={loadingFields}
        onValueChange={handleParameterChange}
        onToggleLock={handleToggleLock}
        onSetAllLocks={handleSetAllLocks}
      />

      {/* Alerts & Collapsible Calculation Memory */}
      <DiagnosticsAndMemory
        alertas={evaluation?.alertas || []}
        formulas={formulas}
        diagnostico={mergedDiagnostico}
      />

      {/* Save Setup Modal */}
      <SaveSetupModal
        open={saveModalOpen}
        vehicle={vehicle}
        setup={setup}
        limites={limites}
        scoreFinal={evaluation ? evaluation.score.geral : null}
        geradoPorIa={geradoPorIa}
        explicacaoIa={explicacaoIa}
        garageCars={garageCars}
        linkedCarId={linkedCarId}
        editingSetupId={editingSetupId}
        initialSetupName={editingSetupName || ''}
        onClose={() => setSaveModalOpen(false)}
        onSaved={(saved, createdCar) => {
          if (createdCar) {
            setGarageCars((prev) => [createdCar, ...prev]);
            setLinkedCarId(createdCar.id);
          } else if (saved.carId) {
            setLinkedCarId(saved.carId);
          }
          setEditingSetupId(saved.id);
          setEditingSetupName(saved.nomeSetup);
          setSaveModalOpen(false);
          setStatusMessage(`Setup "${saved.nomeSetup}" salvo na sua garagem com sucesso.`);
        }}
      />
    </div>
  );
}
