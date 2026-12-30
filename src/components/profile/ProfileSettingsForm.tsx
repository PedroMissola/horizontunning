'use client';

import { useEffect, useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, LogOut, Save } from 'lucide-react';
import {
  DEFAULT_DRIVING_STYLE_STORAGE_KEY,
  DRIVING_STYLES,
  POWER_UNITS,
  TORQUE_UNITS,
  extractApiError,
  type DrivingStyle,
  type GarageCar,
  type PowerUnit,
  type TorqueUnit,
  type UserGarageSettings,
} from '@/components/garage/types';

type UnitSystem = 'metric' | 'imperial';

const VALID_STYLES = new Set<string>(DRIVING_STYLES.map((s) => s.value));

export function ProfileSettingsForm() {
  const idPrefix = useId();
  const router = useRouter();

  const [cars, setCars] = useState<GarageCar[]>([]);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  const [unidadePotenciaPadrao, setUnidadePotenciaPadrao] = useState<PowerUnit>('kW');
  const [unidadeTorquePadrao, setUnidadeTorquePadrao] = useState<TorqueUnit>('Nm');
  const [estiloPilotagemPadrao, setEstiloPilotagemPadrao] = useState<DrivingStyle>('Circuito e Rua');
  const [activeCarId, setActiveCarId] = useState<string>('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'status' | 'error'; message: string } | null>(
    null,
  );

  useEffect(() => {
    try {
      const savedStyle = window.localStorage.getItem(DEFAULT_DRIVING_STYLE_STORAGE_KEY);
      if (savedStyle && VALID_STYLES.has(savedStyle)) {
        setEstiloPilotagemPadrao(savedStyle as DrivingStyle);
      }
    } catch {
      // localStorage may be unavailable in restricted contexts
    }

    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [settingsRes, carsRes] = await Promise.all([
          fetch('/api/v1/garage/settings', { credentials: 'include', cache: 'no-store' }),
          fetch('/api/v1/garage/cars', { credentials: 'include', cache: 'no-store' }),
        ]);

        const [settingsJson, carsJson] = (await Promise.all([
          settingsRes.json().catch(() => null),
          carsRes.json().catch(() => null),
        ])) as [
          { ok?: boolean; data?: UserGarageSettings } | null,
          { ok?: boolean; data?: GarageCar[] } | null,
        ];

        if (!active) return;

        if (carsRes.ok && Array.isArray(carsJson?.data)) {
          setCars(carsJson.data);
        }

        if (settingsRes.ok && settingsJson?.data) {
          const s = settingsJson.data;
          const power = s.unidadePotenciaPadrao || 'kW';
          const torque = s.unidadeTorquePadrao || 'Nm';
          setUnidadePotenciaPadrao(power);
          setUnidadeTorquePadrao(torque);
          setUnitSystem(power === 'hp' ? 'imperial' : 'metric');
          setActiveCarId(s.activeCarId !== null && s.activeCarId !== undefined ? String(s.activeCarId) : '');
        } else if (!settingsRes.ok) {
          setFeedback({
            kind: 'error',
            message: extractApiError(settingsJson, 'Não foi possível carregar suas preferências.'),
          });
        }
      } catch {
        if (active) {
          setFeedback({
            kind: 'error',
            message: 'Falha de conexão ao carregar preferências do perfil.',
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleUnitSystemChange = (nextSystem: UnitSystem) => {
    setUnitSystem(nextSystem);
    if (nextSystem === 'metric') {
      setUnidadePotenciaPadrao('kW');
      setUnidadeTorquePadrao('Nm');
    } else {
      setUnidadePotenciaPadrao('hp');
      setUnidadeTorquePadrao('kgfm');
    }
  };

  const handlePowerUnitChange = (nextPower: PowerUnit) => {
    setUnidadePotenciaPadrao(nextPower);
    setUnitSystem(nextPower === 'hp' ? 'imperial' : 'metric');
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      // Persist UI-only driving style locally (NEVER send unknown keys to .strict() API)
      try {
        window.localStorage.setItem(DEFAULT_DRIVING_STYLE_STORAGE_KEY, estiloPilotagemPadrao);
      } catch {
        // Ignore storage quota / privacy errors
      }

      const strictPayload = {
        activeCarId: activeCarId ? Number(activeCarId) : null,
        unidadePotenciaPadrao,
        unidadeTorquePadrao,
      };

      const res = await fetch('/api/v1/garage/settings', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(strictPayload),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; message?: string } | null;

      if (!res.ok) {
        setFeedback({
          kind: 'error',
          message: extractApiError(json, 'Erro ao salvar preferências.'),
        });
        return;
      }

      setFeedback({
        kind: 'status',
        message: 'Preferências salvas com sucesso.',
      });
    } catch {
      setFeedback({
        kind: 'error',
        message: 'Falha de conexão ao salvar preferências.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    setFeedback(null);
    try {
      await fetch('/api/auth/sign-out', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      router.push('/');
      router.refresh();
    } catch {
      setFeedback({
        kind: 'error',
        message: 'Não foi possível encerrar a sessão. Tente novamente.',
      });
      setSigningOut(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => void handleSave(e)}
        className="rounded-xl border border-border bg-card p-6 space-y-5"
      >
        <div>
          <h2 className="text-lg font-semibold text-foreground">Preferências da Bancada e Garagem</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Defina seu sistema de unidades padrão, estilo de pilotagem inicial e carro ativo.
          </p>
        </div>

        {/* Polite live region for save/error feedback */}
        <div aria-live="polite" aria-atomic="true">
          {feedback ? (
            <div
              role={feedback.kind === 'error' ? 'alert' : 'status'}
              className={
                feedback.kind === 'error'
                  ? 'flex items-center gap-2.5 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive'
                  : 'flex items-center gap-2.5 rounded-lg border border-success/50 bg-success/10 px-4 py-3 text-sm text-success'
              }
            >
              {feedback.kind === 'error' ? (
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.message}</span>
            </div>
          ) : null}
        </div>

        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando preferências...</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${idPrefix}-unit-system`} className="block text-sm font-medium text-foreground">
                Sistema de Unidades
              </label>
              <select
                id={`${idPrefix}-unit-system`}
                value={unitSystem}
                onChange={(e) => handleUnitSystemChange(e.target.value as UnitSystem)}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="metric">Métrico (kW / Nm)</option>
                <option value="imperial">Imperial (hp / kgfm)</option>
              </select>
            </div>

            <div>
              <label htmlFor={`${idPrefix}-driving-style`} className="block text-sm font-medium text-foreground">
                Estilo de Pilotagem Padrão
              </label>
              <select
                id={`${idPrefix}-driving-style`}
                value={estiloPilotagemPadrao}
                onChange={(e) => setEstiloPilotagemPadrao(e.target.value as DrivingStyle)}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              >
                {DRIVING_STYLES.map((style) => (
                  <option key={style.value} value={style.value}>
                    {style.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${idPrefix}-power-unit`} className="block text-sm font-medium text-foreground">
                Unidade de Potência
              </label>
              <select
                id={`${idPrefix}-power-unit`}
                value={unidadePotenciaPadrao}
                onChange={(e) => handlePowerUnitChange(e.target.value as PowerUnit)}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              >
                {POWER_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${idPrefix}-torque-unit`} className="block text-sm font-medium text-foreground">
                Unidade de Torque
              </label>
              <select
                id={`${idPrefix}-torque-unit`}
                value={unidadeTorquePadrao}
                onChange={(e) => setUnidadeTorquePadrao(e.target.value as TorqueUnit)}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              >
                {TORQUE_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor={`${idPrefix}-active-car`} className="block text-sm font-medium text-foreground">
                Carro Ativo Padrão
              </label>
              <select
                id={`${idPrefix}-active-car`}
                value={activeCarId}
                onChange={(e) => setActiveCarId(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="">Nenhum carro padrão selecionado</option>
                {cars.map((car) => (
                  <option key={car.id} value={String(car.id)}>
                    {car.nome} ({car.transmissao})
                  </option>
                ))}
              </select>
              {cars.length === 0 ? (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Cadastre carros na sua Garagem para definir um veículo padrão aqui.
                </p>
              ) : null}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
          <button
            type="submit"
            disabled={loading || saving}
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            <Save className="size-4" aria-hidden="true" />
            {saving ? 'Salvando...' : 'Salvar Preferências'}
          </button>
        </div>
      </form>

      {/* Sign out section */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-6">
        <div>
          <h2 className="text-base font-semibold text-foreground">Sessão da Conta</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Encerre sua sessão neste navegador com segurança.
          </p>
        </div>

        <button
          type="button"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
          className="inline-flex min-h-10 items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-4 text-sm font-semibold text-destructive hover:bg-destructive/20 disabled:opacity-60"
        >
          <LogOut className="size-4" aria-hidden="true" />
          {signingOut ? 'Encerrando...' : 'Encerrar Sessão'}
        </button>
      </div>
    </div>
  );
}
