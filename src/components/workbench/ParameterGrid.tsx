'use client';

import { useId } from 'react';
import { Lock, Unlock } from 'lucide-react';
import {
  resolveFieldBounds,
  type LimitesMap,
  type LockMap,
  type SetupValues,
  type TunerFieldMeta,
  type TunerGroup,
} from './types';

interface ParameterGridProps {
  grupos: TunerGroup[];
  campos: TunerFieldMeta[];
  values: SetupValues;
  previousValues: SetupValues;
  locks: LockMap;
  limites: LimitesMap;
  loadingFields: boolean;
  onValueChange: (chave: string, nextValue: number) => void;
  onToggleLock: (chave: string) => void;
  onSetAllLocks: (locked: boolean) => void;
}

function formatDelta(delta: number, dec: number): string {
  const rounded = Number(delta.toFixed(dec));
  if (rounded === 0) return '0';
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded.toFixed(dec)}`;
}

export default function ParameterGrid({
  grupos,
  campos,
  values,
  previousValues,
  locks,
  limites,
  loadingFields,
  onValueChange,
  onToggleLock,
  onSetAllLocks,
}: ParameterGridProps) {
  const uid = useId();

  if (loadingFields) {
    return (
      <section
        aria-label="Grade de parâmetros de tunagem"
        className="rounded-xl border border-border bg-card p-6"
      >
        <p className="text-sm text-muted-foreground">
          Carregando metadados dos parâmetros do motor físico...
        </p>
      </section>
    );
  }

  if (!grupos.length || !campos.length) {
    return (
      <section
        aria-label="Grade de parâmetros de tunagem"
        className="rounded-xl border border-border bg-card p-6"
      >
        <p className="text-sm text-muted-foreground">
          Nenhum parâmetro disponível no momento.
        </p>
      </section>
    );
  }

  const computableFields = campos.filter((c) => c.computavel !== false);
  const lockedCount = computableFields.filter((c) => locks[c.chave]).length;

  return (
    <section
      aria-labelledby={`${uid}-title`}
      className="space-y-4 rounded-xl border border-border bg-card p-5 text-card-foreground"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 id={`${uid}-title`} className="text-lg font-semibold text-foreground">
            Parâmetros de Tunagem ({computableFields.length} calculáveis)
          </h2>
          <p className="text-xs text-muted-foreground">
            Trave campos individuais para preservá-los ao recalcular ou refinar. Edições manuais
            reavaliam a telemetria automaticamente.
          </p>
        </div>

        <div className="flex items-center gap-2" data-print-hide="true">
          <span className="font-mono text-xs text-muted-foreground">
            {lockedCount}/{computableFields.length} travados
          </span>
          <button
            type="button"
            onClick={() => onSetAllLocks(true)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-input-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
          >
            <Lock className="size-3.5" aria-hidden="true" />
            <span>Travar todos</span>
          </button>
          <button
            type="button"
            onClick={() => onSetAllLocks(false)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-input-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
          >
            <Unlock className="size-3.5" aria-hidden="true" />
            <span>Destravar todos</span>
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {grupos.map((grupo) => {
          const fieldsInGroup = campos.filter((c) => c.grupo === grupo.id);
          if (fieldsInGroup.length === 0) return null;

          return (
            <fieldset
              key={grupo.id}
              className="space-y-3 rounded-lg border border-border bg-background p-4"
            >
              <legend className="px-1.5 text-xs font-semibold uppercase tracking-wide text-primary-accessible">
                {grupo.rotulo}
              </legend>

              <div className="space-y-3">
                {fieldsInGroup.map((field) => {
                  const inputId = `${uid}-${field.chave}`;
                  const isContextOnly = field.computavel === false;
                  const isLocked = isContextOnly || Boolean(locks[field.chave]);
                  const { min, max } = resolveFieldBounds(field, limites);
                  const currentVal = values[field.chave];
                  const prevVal = previousValues[field.chave];
                  const hasDelta =
                    typeof currentVal === 'number' &&
                    typeof prevVal === 'number' &&
                    Number.isFinite(currentVal) &&
                    Number.isFinite(prevVal) &&
                    Math.abs(currentVal - prevVal) >= Math.pow(10, -field.dec) / 2;
                  const delta = hasDelta ? currentVal - prevVal : 0;

                  return (
                    <div
                      key={field.chave}
                      className="flex flex-col gap-1.5 rounded-md border border-border/70 bg-card p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={inputId}
                          className="text-xs font-medium text-foreground"
                        >
                          {field.rotulo}{' '}
                          <span className="font-mono text-muted-foreground">
                            ({field.unidade})
                          </span>
                        </label>

                        <div className="flex items-center gap-1.5">
                          {hasDelta ? (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                                delta > 0
                                  ? 'bg-success/15 text-success'
                                  : 'bg-warning/15 text-warning'
                              }`}
                              title={`Valor anterior: ${prevVal.toFixed(field.dec)} ${field.unidade}`}
                            >
                              {formatDelta(delta, field.dec)}
                            </span>
                          ) : null}

                          {isContextOnly ? (
                            <span
                              className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                              data-print-hide="true"
                            >
                              Fixo
                            </span>
                          ) : (
                            <button
                              type="button"
                              aria-pressed={isLocked}
                              aria-label={
                                isLocked
                                  ? `Destravar ${field.rotulo}`
                                  : `Travar ${field.rotulo}`
                              }
                              onClick={() => onToggleLock(field.chave)}
                              data-print-hide="true"
                              className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded border px-2 text-xs transition-colors ${
                                isLocked
                                  ? 'border-primary-accessible bg-primary/15 text-primary-accessible'
                                  : 'border-input-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                              }`}
                            >
                              {isLocked ? (
                                <Lock className="size-3.5" aria-hidden="true" />
                              ) : (
                                <Unlock className="size-3.5" aria-hidden="true" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          id={inputId}
                          type="number"
                          min={min}
                          max={max}
                          step={field.step}
                          value={
                            typeof currentVal === 'number' && Number.isFinite(currentVal)
                              ? currentVal
                              : ''
                          }
                          placeholder="—"
                          onChange={(e) => {
                            const parsed = Number(e.target.value);
                            if (Number.isFinite(parsed)) {
                              onValueChange(field.chave, parsed);
                            }
                          }}
                          className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-1.5 font-mono text-sm text-foreground"
                        />
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                          {min}–{max}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>
    </section>
  );
}
