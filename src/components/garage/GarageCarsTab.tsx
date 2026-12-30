'use client';

import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import {
  Car,
  ChevronDown,
  ChevronUp,
  Download,
  Pencil,
  Plus,
  Search,
  Sliders,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  DRIVETRAINS,
  DRIVING_STYLES,
  EDITABLE_LIMIT_FIELDS,
  ENGINE_POSITIONS,
  POWER_UNITS,
  TIRE_COMPOUNDS,
  TORQUE_UNITS,
  extractApiError,
  mapCatalogCarToGaragePayload,
  type CatalogCarDetail,
  type CatalogCarSummary,
  type Drivetrain,
  type EnginePosition,
  type GarageCar,
  type GarageCarPayload,
  type GarageLimits,
  type PowerUnit,
  type TorqueUnit,
} from './types';

interface GarageCarsTabProps {
  cars: GarageCar[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (kind: 'status' | 'error', message: string) => void;
}

interface CarFormState {
  nome: string;
  descricao: string;
  potencia: string;
  unidadePotencia: PowerUnit;
  torque: string;
  unidadeTorque: TorqueUnit;
  peso: string;
  pesoDianteira: string;
  cilindrada: string;
  transmissao: Drivetrain;
  posicaoMotor: EnginePosition;
  velocidadeMaxima: string;
  acel0a97: string;
  acel0a161: string;
  gLateral: string;
  tipoPneu: string;
  estiloPilotagem: string;
  usoUrbano: boolean;
  corCarro: string;
  limites: Record<string, string>;
}

function createDefaultForm(): CarFormState {
  return {
    nome: '',
    descricao: '',
    potencia: '700',
    unidadePotencia: 'kW',
    torque: '850',
    unidadeTorque: 'Nm',
    peso: '1450',
    pesoDianteira: '54',
    cilindrada: '4.0',
    transmissao: 'AWD',
    posicaoMotor: 'Dianteiro',
    velocidadeMaxima: '340',
    acel0a97: '2.6',
    acel0a161: '5.4',
    gLateral: '1.25',
    tipoPneu: 'Semi-Slick',
    estiloPilotagem: 'Circuito e Rua',
    usoUrbano: false,
    corCarro: '#dc2626',
    limites: {},
  };
}

function carToForm(car: GarageCar): CarFormState {
  const limites: Record<string, string> = {};
  for (const field of EDITABLE_LIMIT_FIELDS) {
    if (typeof car.limites?.[field.keyMin] === 'number') {
      limites[field.keyMin] = String(car.limites[field.keyMin]);
    }
    if (typeof car.limites?.[field.keyMax] === 'number') {
      limites[field.keyMax] = String(car.limites[field.keyMax]);
    }
  }
  return {
    nome: car.nome || '',
    descricao: car.descricao || '',
    potencia: String(car.potencia ?? ''),
    unidadePotencia: car.unidadePotencia || 'kW',
    torque: String(car.torque ?? ''),
    unidadeTorque: car.unidadeTorque || 'Nm',
    peso: String(car.peso ?? ''),
    pesoDianteira: String(car.pesoDianteira ?? ''),
    cilindrada: String(car.cilindrada ?? ''),
    transmissao: car.transmissao || 'AWD',
    posicaoMotor: car.posicaoMotor || 'Dianteiro',
    velocidadeMaxima: String(car.velocidadeMaxima ?? ''),
    acel0a97: String(car.acel0a97 ?? ''),
    acel0a161: String(car.acel0a161 ?? ''),
    gLateral: String(car.gLateral ?? ''),
    tipoPneu: car.tipoPneu || 'Semi-Slick',
    estiloPilotagem: car.estiloPilotagem || 'Circuito e Rua',
    usoUrbano: Boolean(car.usoUrbano),
    corCarro: car.corCarro || '#dc2626',
    limites,
  };
}

function payloadToForm(payload: GarageCarPayload): CarFormState {
  const base = createDefaultForm();
  return {
    ...base,
    nome: payload.nome || '',
    descricao: payload.descricao || '',
    potencia: payload.potencia !== undefined ? String(payload.potencia) : base.potencia,
    unidadePotencia: payload.unidadePotencia || base.unidadePotencia,
    torque: payload.torque !== undefined ? String(payload.torque) : base.torque,
    unidadeTorque: payload.unidadeTorque || base.unidadeTorque,
    peso: payload.peso !== undefined ? String(payload.peso) : base.peso,
    pesoDianteira: payload.pesoDianteira !== undefined ? String(payload.pesoDianteira) : base.pesoDianteira,
    cilindrada: payload.cilindrada !== undefined ? String(payload.cilindrada) : base.cilindrada,
    transmissao: payload.transmissao || base.transmissao,
    posicaoMotor: payload.posicaoMotor || base.posicaoMotor,
    velocidadeMaxima:
      payload.velocidadeMaxima !== undefined ? String(payload.velocidadeMaxima) : base.velocidadeMaxima,
    acel0a97: payload.acel0a97 !== undefined ? String(payload.acel0a97) : base.acel0a97,
    acel0a161: payload.acel0a161 !== undefined ? String(payload.acel0a161) : base.acel0a161,
    gLateral: payload.gLateral !== undefined ? String(payload.gLateral) : base.gLateral,
    tipoPneu: payload.tipoPneu || base.tipoPneu,
    estiloPilotagem: payload.estiloPilotagem || base.estiloPilotagem,
    usoUrbano: payload.usoUrbano ?? base.usoUrbano,
    corCarro: payload.corCarro || base.corCarro,
  };
}

function parseOptionalNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function buildStrictPayload(form: CarFormState): GarageCarPayload {
  const payload: GarageCarPayload = {
    nome: form.nome.trim(),
    descricao: form.descricao.trim(),
    unidadePotencia: form.unidadePotencia,
    unidadeTorque: form.unidadeTorque,
    transmissao: form.transmissao,
    posicaoMotor: form.posicaoMotor,
    tipoPneu: form.tipoPneu,
    estiloPilotagem: form.estiloPilotagem,
    usoUrbano: form.usoUrbano,
  };

  if (/^#[0-9a-fA-F]{3,8}$/.test(form.corCarro.trim())) {
    payload.corCarro = form.corCarro.trim();
  }

  const numericMap: Array<[keyof GarageCarPayload, string]> = [
    ['potencia', form.potencia],
    ['torque', form.torque],
    ['peso', form.peso],
    ['pesoDianteira', form.pesoDianteira],
    ['cilindrada', form.cilindrada],
    ['velocidadeMaxima', form.velocidadeMaxima],
    ['acel0a97', form.acel0a97],
    ['acel0a161', form.acel0a161],
    ['gLateral', form.gLateral],
  ];

  for (const [key, raw] of numericMap) {
    const val = parseOptionalNumber(raw);
    if (val !== undefined) {
      (payload as unknown as Record<string, unknown>)[key] = val;
    }
  }

  const limites: GarageLimits = {};
  for (const field of EDITABLE_LIMIT_FIELDS) {
    const minVal = parseOptionalNumber(form.limites[field.keyMin] || '');
    const maxVal = parseOptionalNumber(form.limites[field.keyMax] || '');
    if (minVal !== undefined) limites[field.keyMin] = minVal;
    if (maxVal !== undefined) limites[field.keyMax] = maxVal;
  }
  if (Object.keys(limites).length > 0) {
    payload.limites = limites;
  }

  return payload;
}

export function GarageCarsTab({ cars, loading, onRefresh, onNotify }: GarageCarsTabProps) {
  const idPrefix = useId();
  const [panelMode, setPanelMode] = useState<'none' | 'manual' | 'catalog'>('none');
  const [editingCarId, setEditingCarId] = useState<number | null>(null);
  const [form, setForm] = useState<CarFormState>(createDefaultForm);
  const [showLimits, setShowLimits] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Catalog import state
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogResults, setCatalogResults] = useState<CatalogCarSummary[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [importingSlug, setImportingSlug] = useState<string | null>(null);

  // Delete confirmation dialog state
  const [carToDelete, setCarToDelete] = useState<GarageCar | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (panelMode !== 'catalog') return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setCatalogLoading(true);
      try {
        const params = new URLSearchParams({ limit: '10' });
        if (catalogQuery.trim()) params.set('q', catalogQuery.trim());
        const res = await fetch(`/api/v1/catalog/cars?${params.toString()}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        const json = (await res.json()) as { ok?: boolean; data?: CatalogCarSummary[] };
        if (res.ok && Array.isArray(json.data)) {
          setCatalogResults(json.data);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          onNotify('error', 'Não foi possível consultar o catálogo público.');
        }
      } finally {
        setCatalogLoading(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [panelMode, catalogQuery, onNotify]);

  const openCreateManual = () => {
    setEditingCarId(null);
    setForm(createDefaultForm());
    setShowLimits(false);
    setPanelMode('manual');
  };

  const openEditCar = (car: GarageCar) => {
    setEditingCarId(car.id);
    setForm(carToForm(car));
    setShowLimits(false);
    setPanelMode('manual');
  };

  const closePanel = () => {
    setPanelMode('none');
    setEditingCarId(null);
  };

  const handleSaveCar = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.nome.trim()) {
      onNotify('error', 'Informe o nome do carro antes de salvar.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = buildStrictPayload(form);
      const url = editingCarId ? `/api/v1/garage/cars/${editingCarId}` : '/api/v1/garage/cars';
      const method = editingCarId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };

      if (!res.ok) {
        onNotify('error', extractApiError(json, 'Erro ao salvar carro na garagem.'));
        return;
      }

      onNotify(
        'status',
        editingCarId
          ? `Carro "${payload.nome}" atualizado com sucesso.`
          : `Carro "${payload.nome}" adicionado à garagem.`,
      );
      closePanel();
      await onRefresh();
    } catch {
      onNotify('error', 'Falha de conexão ao salvar carro.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleImportCatalogCar = async (slug: string, directSave: boolean) => {
    setImportingSlug(slug);
    try {
      const detailRes = await fetch(`/api/v1/catalog/cars/${encodeURIComponent(slug)}`, {
        cache: 'no-store',
      });
      const detailJson = (await detailRes.json()) as { ok?: boolean; data?: CatalogCarDetail };
      if (!detailRes.ok || !detailJson.data) {
        onNotify('error', extractApiError(detailJson, 'Carro não encontrado no catálogo.'));
        return;
      }

      const payload = mapCatalogCarToGaragePayload(detailJson.data);

      if (!directSave) {
        setEditingCarId(null);
        setForm(payloadToForm(payload));
        setShowLimits(false);
        setPanelMode('manual');
        onNotify('status', `Ficha de "${payload.nome}" carregada para revisão.`);
        return;
      }

      const createRes = await fetch('/api/v1/garage/cars', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const createJson = (await createRes.json()) as { ok?: boolean; message?: string };
      if (!createRes.ok) {
        onNotify('error', extractApiError(createJson, 'Erro ao importar carro do catálogo.'));
        return;
      }

      onNotify('status', `"${payload.nome}" importado do catálogo para sua garagem.`);
      setPanelMode('none');
      await onRefresh();
    } catch {
      onNotify('error', 'Falha de conexão ao importar carro do catálogo.');
    } finally {
      setImportingSlug(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!carToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/v1/garage/cars/${carToDelete.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok) {
        onNotify('error', extractApiError(json, 'Erro ao excluir carro.'));
        return;
      }
      onNotify('status', `Carro "${carToDelete.nome}" removido da garagem.`);
      setCarToDelete(null);
      await onRefresh();
    } catch {
      onNotify('error', 'Falha de conexão ao excluir carro.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Meus Carros</h2>
          <p className="text-sm text-muted-foreground">
            Cadastre fichas técnicas manualmente ou importe diretamente do catálogo público.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateManual}
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-4" aria-hidden="true" />
            Novo Carro
          </button>
          <button
            type="button"
            onClick={() => setPanelMode(panelMode === 'catalog' ? 'none' : 'catalog')}
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-input-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            <Download className="size-4" aria-hidden="true" />
            Importar do Catálogo
          </button>
        </div>
      </div>

      {/* Catalog import panel */}
      {panelMode === 'catalog' ? (
        <section
          aria-label="Importar carro do catálogo público"
          className="rounded-xl border border-border bg-card p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-foreground">Importar do Catálogo</h3>
            <button
              type="button"
              onClick={closePanel}
              aria-label="Fechar painel de importação"
              className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div>
            <label htmlFor={`${idPrefix}-catalog-q`} className="block text-sm font-medium text-foreground">
              Buscar modelo ou fabricante no catálogo
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id={`${idPrefix}-catalog-q`}
                type="search"
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                placeholder="Ex.: Porsche, Ferrari, Nissan GT-R..."
                className="min-h-10 w-full rounded-md border border-input-border bg-background pl-9 pr-3 py-2 text-sm text-foreground"
              />
            </div>
          </div>

          {catalogLoading ? (
            <p className="text-sm text-muted-foreground">Buscando modelos no catálogo...</p>
          ) : catalogResults.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum modelo encontrado para &ldquo;{catalogQuery}&rdquo;.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-background">
              {catalogResults.map((item) => {
                const busy = importingSlug === item.slug;
                return (
                  <li
                    key={item.slug}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-foreground">{item.displayName}</p>
                      <p className="text-xs text-muted-foreground">
                        {[
                          item.year ? String(item.year) : null,
                          item.make || null,
                          item.drivetrain || null,
                          item.classLetter && item.pi ? `${item.classLetter} ${item.pi}` : null,
                          item.curbWeightKg ? `${Math.round(item.curbWeightKg)} kg` : null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleImportCatalogCar(item.slug, false)}
                        className="inline-flex min-h-9 items-center rounded-md border border-input-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-60"
                      >
                        Editar antes
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleImportCatalogCar(item.slug, true)}
                        className="inline-flex min-h-9 items-center rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
                      >
                        {busy ? 'Importando...' : 'Importar'}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {/* Manual Create / Edit Form */}
      {panelMode === 'manual' ? (
        <form
          onSubmit={(e) => void handleSaveCar(e)}
          className="rounded-xl border border-border bg-card p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
            <h3 className="text-base font-semibold text-foreground">
              {editingCarId ? 'Editar Carro da Garagem' : 'Cadastrar Carro Manualmente'}
            </h3>
            <button
              type="button"
              onClick={closePanel}
              aria-label="Fechar formulário de carro"
              className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor={`${idPrefix}-nome`} className="block text-sm font-medium text-foreground">
                Nome do Carro *
              </label>
              <input
                id={`${idPrefix}-nome`}
                type="text"
                required
                maxLength={160}
                value={form.nome}
                onChange={(e) => setForm((prev) => ({ ...prev, nome: e.target.value }))}
                placeholder="Ex.: Nissan GT-R R35 Nismo"
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-cor`} className="block text-sm font-medium text-foreground">
                Cor de Identificação
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  id={`${idPrefix}-cor`}
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(form.corCarro) ? form.corCarro : '#dc2626'}
                  onChange={(e) => setForm((prev) => ({ ...prev, corCarro: e.target.value }))}
                  className="h-10 w-12 cursor-pointer rounded-md border border-input-border bg-background p-1"
                />
                <span className="font-mono text-xs text-muted-foreground">{form.corCarro}</span>
              </div>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor={`${idPrefix}-desc`} className="block text-sm font-medium text-foreground">
                Descrição / Observações
              </label>
              <input
                id={`${idPrefix}-desc`}
                type="text"
                maxLength={500}
                value={form.descricao}
                onChange={(e) => setForm((prev) => ({ ...prev, descricao: e.target.value }))}
                placeholder="Motor, upgrades, classe PI..."
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-transmissao`} className="block text-sm font-medium text-foreground">
                Tração
              </label>
              <select
                id={`${idPrefix}-transmissao`}
                value={form.transmissao}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, transmissao: e.target.value as Drivetrain }))
                }
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              >
                {DRIVETRAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${idPrefix}-posmotor`} className="block text-sm font-medium text-foreground">
                Posição do Motor
              </label>
              <select
                id={`${idPrefix}-posmotor`}
                value={form.posicaoMotor}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, posicaoMotor: e.target.value as EnginePosition }))
                }
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              >
                {ENGINE_POSITIONS.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${idPrefix}-pneu`} className="block text-sm font-medium text-foreground">
                Composto do Pneu
              </label>
              <select
                id={`${idPrefix}-pneu`}
                value={form.tipoPneu}
                onChange={(e) => setForm((prev) => ({ ...prev, tipoPneu: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              >
                {TIRE_COMPOUNDS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${idPrefix}-estilo`} className="block text-sm font-medium text-foreground">
                Estilo de Pilotagem
              </label>
              <select
                id={`${idPrefix}-estilo`}
                value={form.estiloPilotagem}
                onChange={(e) => setForm((prev) => ({ ...prev, estiloPilotagem: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              >
                {DRIVING_STYLES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${idPrefix}-potencia`} className="block text-sm font-medium text-foreground">
                Potência
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id={`${idPrefix}-potencia`}
                  type="number"
                  step="any"
                  min={1}
                  max={5000}
                  value={form.potencia}
                  onChange={(e) => setForm((prev) => ({ ...prev, potencia: e.target.value }))}
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
                />
                <label htmlFor={`${idPrefix}-unid-pot`} className="visually-hidden">
                  Unidade de potência
                </label>
                <select
                  id={`${idPrefix}-unid-pot`}
                  value={form.unidadePotencia}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, unidadePotencia: e.target.value as PowerUnit }))
                  }
                  className="min-h-10 rounded-md border border-input-border bg-background px-2.5 py-2 text-sm text-foreground"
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
              <label htmlFor={`${idPrefix}-torque`} className="block text-sm font-medium text-foreground">
                Torque
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id={`${idPrefix}-torque`}
                  type="number"
                  step="any"
                  min={1}
                  max={10000}
                  value={form.torque}
                  onChange={(e) => setForm((prev) => ({ ...prev, torque: e.target.value }))}
                  className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
                />
                <label htmlFor={`${idPrefix}-unid-torq`} className="visually-hidden">
                  Unidade de torque
                </label>
                <select
                  id={`${idPrefix}-unid-torq`}
                  value={form.unidadeTorque}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, unidadeTorque: e.target.value as TorqueUnit }))
                  }
                  className="min-h-10 rounded-md border border-input-border bg-background px-2.5 py-2 text-sm text-foreground"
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
              <label htmlFor={`${idPrefix}-peso`} className="block text-sm font-medium text-foreground">
                Peso (kg)
              </label>
              <input
                id={`${idPrefix}-peso`}
                type="number"
                step="any"
                min={200}
                max={6000}
                value={form.peso}
                onChange={(e) => setForm((prev) => ({ ...prev, peso: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-pesod`} className="block text-sm font-medium text-foreground">
                Peso Dianteiro (%)
              </label>
              <input
                id={`${idPrefix}-pesod`}
                type="number"
                step="0.1"
                min={10}
                max={90}
                value={form.pesoDianteira}
                onChange={(e) => setForm((prev) => ({ ...prev, pesoDianteira: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-vmax`} className="block text-sm font-medium text-foreground">
                Velocidade Máx. (km/h)
              </label>
              <input
                id={`${idPrefix}-vmax`}
                type="number"
                step="any"
                min={50}
                max={700}
                value={form.velocidadeMaxima}
                onChange={(e) => setForm((prev) => ({ ...prev, velocidadeMaxima: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-cil`} className="block text-sm font-medium text-foreground">
                Cilindrada (L)
              </label>
              <input
                id={`${idPrefix}-cil`}
                type="number"
                step="0.1"
                min={0.1}
                max={20}
                value={form.cilindrada}
                onChange={(e) => setForm((prev) => ({ ...prev, cilindrada: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-acel97`} className="block text-sm font-medium text-foreground">
                0–97 km/h (s)
              </label>
              <input
                id={`${idPrefix}-acel97`}
                type="number"
                step="0.01"
                min={0.3}
                max={30}
                value={form.acel0a97}
                onChange={(e) => setForm((prev) => ({ ...prev, acel0a97: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-glat`} className="block text-sm font-medium text-foreground">
                G Lateral
              </label>
              <input
                id={`${idPrefix}-glat`}
                type="number"
                step="0.01"
                min={0.2}
                max={5}
                value={form.gLateral}
                onChange={(e) => setForm((prev) => ({ ...prev, gLateral: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <input
              id={`${idPrefix}-urbano`}
              type="checkbox"
              checked={form.usoUrbano}
              onChange={(e) => setForm((prev) => ({ ...prev, usoUrbano: e.target.checked }))}
              className="size-4 rounded border-input-border accent-primary"
            />
            <label htmlFor={`${idPrefix}-urbano`} className="text-sm font-medium text-foreground">
              Uso urbano / asfalto irregular (ajusta altura e curso de suspensão)
            </label>
          </div>

          {/* Collapsible Tuning Limits */}
          <div className="rounded-lg border border-border bg-background">
            <button
              type="button"
              onClick={() => setShowLimits((v) => !v)}
              aria-expanded={showLimits}
              className="flex min-h-11 w-full items-center justify-between px-4 text-sm font-medium text-foreground hover:bg-muted/50"
            >
              <span className="inline-flex items-center gap-2">
                <Sliders className="size-4 text-primary-accessible" aria-hidden="true" />
                Limites de Tunagem Personalizados (Opcional)
              </span>
              {showLimits ? (
                <ChevronUp className="size-4 text-muted-foreground" aria-hidden="true" />
              ) : (
                <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
              )}
            </button>

            {showLimits ? (
              <div className="grid gap-3 border-t border-border p-4 sm:grid-cols-2">
                {EDITABLE_LIMIT_FIELDS.map((field) => (
                  <fieldset key={field.keyMin} className="rounded-md border border-border/70 p-3">
                    <legend className="px-1 text-xs font-medium text-muted-foreground">
                      {field.label} ({field.unit})
                    </legend>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor={`${idPrefix}-${field.keyMin}`}
                          className="block text-xs text-muted-foreground"
                        >
                          Mínimo
                        </label>
                        <input
                          id={`${idPrefix}-${field.keyMin}`}
                          type="number"
                          step={field.step}
                          value={form.limites[field.keyMin] ?? ''}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              limites: { ...prev.limites, [field.keyMin]: e.target.value },
                            }))
                          }
                          className="mt-1 min-h-9 w-full rounded-md border border-input-border bg-card px-2.5 py-1 text-xs text-foreground"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`${idPrefix}-${field.keyMax}`}
                          className="block text-xs text-muted-foreground"
                        >
                          Máximo
                        </label>
                        <input
                          id={`${idPrefix}-${field.keyMax}`}
                          type="number"
                          step={field.step}
                          value={form.limites[field.keyMax] ?? ''}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              limites: { ...prev.limites, [field.keyMax]: e.target.value },
                            }))
                          }
                          className="mt-1 min-h-9 w-full rounded-md border border-input-border bg-card px-2.5 py-1 text-xs text-foreground"
                        />
                      </div>
                    </div>
                  </fieldset>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closePanel}
              disabled={submitting}
              className="inline-flex min-h-10 items-center rounded-md border border-input-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-10 items-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? 'Salvando...' : editingCarId ? 'Salvar Alterações' : 'Cadastrar Carro'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Cars List or Empty State */}
      {loading ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Carregando carros da garagem...
        </div>
      ) : cars.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center space-y-4">
          <Car className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Sua garagem ainda não tem carros salvos
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Importe um modelo do catálogo público, cadastre uma ficha manual ou abra a bancada de
              tunagem.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/cars"
              className="inline-flex min-h-10 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Explorar Catálogo
            </Link>
            <Link
              href="/workbench"
              className="inline-flex min-h-10 items-center rounded-md border border-input-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted"
            >
              Ir para Bancada
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {cars.map((car) => (
            <article
              key={car.id}
              className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 text-card-foreground"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="size-3.5 shrink-0 rounded-full border border-border"
                      style={{ backgroundColor: car.corCarro || '#dc2626' }}
                      aria-hidden="true"
                    />
                    <h3 className="truncate text-base font-semibold text-foreground">{car.nome}</h3>
                  </div>
                  <span className="shrink-0 rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-xs font-medium text-foreground">
                    {car.transmissao}
                  </span>
                </div>

                {car.descricao ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">{car.descricao}</p>
                ) : null}

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-border/70 bg-background/60 p-3 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Potência / Torque</dt>
                    <dd className="mt-0.5 font-mono font-medium text-foreground">
                      {car.potencia} {car.unidadePotencia} / {car.torque} {car.unidadeTorque}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Peso / Diant.</dt>
                    <dd className="mt-0.5 font-mono font-medium text-foreground">
                      {car.peso} kg ({car.pesoDianteira}%)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Motor / Pneu</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {car.posicaoMotor} • {car.tipoPneu}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Estilo / V. Máx</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {car.estiloPilotagem} • {car.velocidadeMaxima} km/h
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <Link
                  href="/workbench"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-muted px-3 text-xs font-medium text-foreground hover:bg-muted/80"
                >
                  <Wrench className="size-3.5" aria-hidden="true" />
                  Bancada
                </Link>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditCar(car)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-input-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => setCarToDelete(car)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 text-xs font-medium text-destructive hover:bg-destructive/20"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    Excluir
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(carToDelete)}
        title="Excluir carro da garagem?"
        description={
          carToDelete
            ? `Tem certeza que deseja remover "${carToDelete.nome}" da sua garagem? Esta ação não pode ser desfeita.`
            : ''
        }
        confirmLabel="Excluir carro"
        cancelLabel="Cancelar"
        variant="destructive"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setCarToDelete(null)}
      />
    </div>
  );
}
