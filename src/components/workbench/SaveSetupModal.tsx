'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import {
  filterSetupDados,
  filterValidLimits,
  workbenchFetch,
  type GarageCar,
  type GarageSetupDetail,
  type LimitesMap,
  type SetupValues,
  type VehicleSpec,
} from './types';

interface SaveSetupModalProps {
  open: boolean;
  vehicle: VehicleSpec;
  setup: SetupValues;
  limites: LimitesMap;
  scoreFinal: number | null;
  geradoPorIa: boolean;
  explicacaoIa: string;
  garageCars: GarageCar[];
  linkedCarId: number | null;
  editingSetupId: number | null;
  initialSetupName: string;
  onClose: () => void;
  onSaved: (saved: GarageSetupDetail, createdCar?: GarageCar | null) => void;
}

export default function SaveSetupModal({
  open,
  vehicle,
  setup,
  limites,
  scoreFinal,
  geradoPorIa,
  explicacaoIa,
  garageCars,
  linkedCarId,
  editingSetupId,
  initialSetupName,
  onClose,
  onSaved,
}: SaveSetupModalProps) {
  const uid = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const [nomeSetup, setNomeSetup] = useState(
    initialSetupName || `${vehicle.nomeCarro} — ${vehicle.estiloPilotagem}`,
  );
  const [carMode, setCarMode] = useState<'existing' | 'create' | 'none'>(
    linkedCarId ? 'existing' : garageCars.length > 0 ? 'existing' : 'create',
  );
  const [selectedCarId, setSelectedCarId] = useState<number | ''>(
    linkedCarId ?? (garageCars[0]?.id ?? ''),
  );
  const [saveMode, setSaveMode] = useState<'update' | 'create'>(
    editingSetupId ? 'update' : 'create',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setError(null);
    setNomeSetup(
      initialSetupName || `${vehicle.nomeCarro} — ${vehicle.estiloPilotagem}`,
    );
    setSaveMode(editingSetupId ? 'update' : 'create');
    if (linkedCarId) {
      setCarMode('existing');
      setSelectedCarId(linkedCarId);
    } else if (garageCars.length > 0) {
      setCarMode('existing');
      setSelectedCarId(garageCars[0].id);
    } else {
      setCarMode('create');
      setSelectedCarId('');
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey && (active === first || !dialogRef.current.contains(active))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (active === last || !dialogRef.current.contains(active))) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, editingSetupId, garageCars, initialSetupName, linkedCarId, onClose, vehicle.estiloPilotagem, vehicle.nomeCarro]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = nomeSetup.trim();
    if (!trimmedName) {
      setError('Informe um nome para o setup.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      let targetCarId: number | null = null;
      let createdCar: GarageCar | null = null;

      if (carMode === 'create') {
        const carPayload: Record<string, unknown> = {
          nome: vehicle.nomeCarro.trim() || 'Veículo da Bancada',
          potencia: vehicle.potencia,
          unidadePotencia: vehicle.unidadePotencia,
          torque: vehicle.torque,
          unidadeTorque: vehicle.unidadeTorque,
          peso: vehicle.peso,
          pesoDianteira: vehicle.pesoDianteira,
          transmissao: vehicle.transmissao,
          posicaoMotor: vehicle.posicaoMotor,
          velocidadeMaxima: vehicle.velocidadeMaxima,
          tipoPneu: vehicle.tipoPneu,
          estiloPilotagem: vehicle.estiloPilotagem,
          usoUrbano: vehicle.usoUrbano,
          limites: filterValidLimits(limites),
        };
        if (typeof vehicle.cilindrada === 'number' && vehicle.cilindrada >= 0.1) {
          carPayload.cilindrada = vehicle.cilindrada;
        }
        if (typeof vehicle.acel0a97 === 'number' && vehicle.acel0a97 >= 0.3) {
          carPayload.acel0a97 = vehicle.acel0a97;
        }
        if (typeof vehicle.acel0a161 === 'number' && vehicle.acel0a161 >= 0.5) {
          carPayload.acel0a161 = vehicle.acel0a161;
        }
        if (typeof vehicle.gLateral === 'number' && vehicle.gLateral >= 0.2) {
          carPayload.gLateral = vehicle.gLateral;
        }

        const carRes = await workbenchFetch<{ ok: boolean; data: GarageCar }>(
          '/api/v1/garage/cars',
          {
            method: 'POST',
            body: JSON.stringify(carPayload),
          },
        );
        createdCar = carRes.data;
        targetCarId = carRes.data.id;
      } else if (carMode === 'existing' && typeof selectedCarId === 'number') {
        targetCarId = selectedCarId;
      }

      const setupPayload: Record<string, unknown> = {
        nomeSetup: trimmedName,
        carId: targetCarId,
        estiloPilotagem: vehicle.estiloPilotagem,
        geradoPorIa,
        dados: filterSetupDados(setup, vehicle),
      };
      if (typeof scoreFinal === 'number' && Number.isFinite(scoreFinal)) {
        setupPayload.scoreFinal = Math.max(0, Math.min(100, Math.round(scoreFinal)));
      }
      if (explicacaoIa.trim()) {
        setupPayload.explicacaoIa = explicacaoIa.trim().slice(0, 4000);
      }

      const isUpdate = editingSetupId !== null && saveMode === 'update';
      const url = isUpdate
        ? `/api/v1/garage/setups/${editingSetupId}`
        : '/api/v1/garage/setups';
      const method = isUpdate ? 'PUT' : 'POST';

      const res = await workbenchFetch<{ ok: boolean; data: GarageSetupDetail }>(url, {
        method,
        body: JSON.stringify(setupPayload),
      });

      onSaved(res.data, createdCar);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar setup na garagem.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      data-print-hide="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${uid}-title`}
        className="w-full max-w-lg rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border pb-3">
          <div>
            <h2 id={`${uid}-title`} className="text-lg font-semibold text-foreground">
              Salvar Setup na Garagem
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Os 26 parâmetros e dados do veículo serão salvos na sua conta privada.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de salvamento"
            className="inline-flex size-9 items-center justify-center rounded-md border border-input-border bg-background text-foreground hover:bg-muted"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor={`${uid}-name`}
              className="mb-1.5 block text-xs font-medium text-foreground"
            >
              Nome do Setup
            </label>
            <input
              ref={inputRef}
              id={`${uid}-name`}
              type="text"
              required
              maxLength={160}
              value={nomeSetup}
              onChange={(e) => setNomeSetup(e.target.value)}
              className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>

          {editingSetupId !== null ? (
            <fieldset className="space-y-2 rounded-lg border border-border bg-background p-3">
              <legend className="px-1 text-xs font-medium text-muted-foreground">
                Modo de gravação
              </legend>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  type="radio"
                  name="saveMode"
                  checked={saveMode === 'update'}
                  onChange={() => setSaveMode('update')}
                  className="accent-primary"
                />
                <span>Atualizar setup atual (#{editingSetupId})</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  type="radio"
                  name="saveMode"
                  checked={saveMode === 'create'}
                  onChange={() => setSaveMode('create')}
                  className="accent-primary"
                />
                <span>Salvar como uma nova cópia</span>
              </label>
            </fieldset>
          ) : null}

          <fieldset className="space-y-2.5 rounded-lg border border-border bg-background p-3">
            <legend className="px-1 text-xs font-medium text-muted-foreground">
              Vínculo com carro da garagem
            </legend>

            {garageCars.length > 0 ? (
              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  type="radio"
                  name="carMode"
                  checked={carMode === 'existing'}
                  onChange={() => setCarMode('existing')}
                  className="accent-primary"
                />
                <span>Vincular a um carro existente</span>
              </label>
            ) : null}

            {carMode === 'existing' && garageCars.length > 0 ? (
              <div className="pl-6">
                <label htmlFor={`${uid}-car-select`} className="visually-hidden">
                  Escolher carro da garagem
                </label>
                <select
                  id={`${uid}-car-select`}
                  value={selectedCarId}
                  onChange={(e) => setSelectedCarId(Number(e.target.value))}
                  className="min-h-10 w-full rounded-md border border-input-border bg-card px-3 py-2 text-sm text-foreground"
                >
                  {garageCars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome} ({c.transmissao || 'RWD'})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="radio"
                name="carMode"
                checked={carMode === 'create'}
                onChange={() => setCarMode('create')}
                className="accent-primary"
              />
              <span>
                Criar carro automaticamente na garagem ({vehicle.nomeCarro || 'Veículo atual'})
              </span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="radio"
                name="carMode"
                checked={carMode === 'none'}
                onChange={() => setCarMode('none')}
                className="accent-primary"
              />
              <span>Salvar sem vincular a um carro</span>
            </label>
          </fieldset>

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-10 items-center rounded-md border border-input-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              <span>{saving ? 'Salvando...' : 'Salvar Setup'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
