'use client';

import { AlertCircle, AlertTriangle, CheckCircle2, FileText } from 'lucide-react';
import type { EvaluateAlert } from './types';

interface DiagnosticsAndMemoryProps {
  alertas: EvaluateAlert[];
  formulas: unknown;
  diagnostico: Record<string, unknown> | null;
}

function getAlertMeta(nivel: EvaluateAlert['nivel']) {
  if (nivel === 'critical') {
    return {
      label: 'Crítico',
      Icon: AlertCircle,
      containerClass: 'border-destructive/40 bg-destructive/10',
      badgeClass: 'text-destructive',
    };
  }
  if (nivel === 'warn') {
    return {
      label: 'Atenção',
      Icon: AlertTriangle,
      containerClass: 'border-warning/40 bg-warning/10',
      badgeClass: 'text-warning',
    };
  }
  return {
    label: 'OK',
    Icon: CheckCircle2,
    containerClass: 'border-success/40 bg-success/10',
    badgeClass: 'text-success',
  };
}

function formatFormulaEntries(formulas: unknown): Array<{ key: string; value: string }> {
  if (!formulas) return [];
  if (Array.isArray(formulas)) {
    return formulas.map((item, idx) => ({
      key: `Passo ${idx + 1}`,
      value: typeof item === 'string' ? item : JSON.stringify(item),
    }));
  }
  if (typeof formulas === 'object') {
    return Object.entries(formulas as Record<string, unknown>).map(([k, v]) => ({
      key: k,
      value: typeof v === 'string' ? v : JSON.stringify(v),
    }));
  }
  return [{ key: 'Resumo', value: String(formulas) }];
}

function formatDiagValue(val: unknown): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'number') return Number.isInteger(val) ? String(val) : val.toFixed(2);
  if (typeof val === 'boolean') return val ? 'Sim' : 'Não';
  if (typeof val === 'string') return val;
  return JSON.stringify(val);
}

export default function DiagnosticsAndMemory({
  alertas,
  formulas,
  diagnostico,
}: DiagnosticsAndMemoryProps) {
  const formulaRows = formatFormulaEntries(formulas);
  const diagEntries = diagnostico
    ? Object.entries(diagnostico).filter(([, v]) => v !== undefined && v !== null)
    : [];

  return (
    <section
      aria-label="Alertas de diagnóstico e memória de cálculo"
      className="space-y-4"
    >
      {/* Diagnostic Alerts */}
      <article className="rounded-xl border border-border bg-card p-5 text-card-foreground">
        <h2 className="text-base font-semibold text-foreground">
          Alertas &amp; Diagnóstico Físico
        </h2>

        {alertas.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Execute o cálculo ou edite um parâmetro para gerar os diagnósticos do setup.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {alertas.map((alert, index) => {
              const { label, Icon, containerClass, badgeClass } = getAlertMeta(alert.nivel);
              return (
                <li
                  key={`${alert.subsistema}-${alert.titulo}-${index}`}
                  className={`flex items-start gap-3 rounded-lg border p-3 ${containerClass}`}
                >
                  <Icon
                    className={`mt-0.5 size-4 shrink-0 ${badgeClass}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold uppercase tracking-wide ${badgeClass}`}
                      >
                        {label}
                      </span>
                      <span className="rounded bg-background/80 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                        {alert.subsistema}
                      </span>
                      <strong className="text-sm font-semibold text-foreground">
                        {alert.titulo}
                      </strong>
                    </div>
                    <p className="text-xs leading-relaxed text-foreground/90">
                      {alert.detalhe}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </article>

      {/* Collapsible Calculation Memory */}
      {formulaRows.length > 0 || diagEntries.length > 0 ? (
        <details className="rounded-xl border border-border bg-card p-5 text-card-foreground">
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground">
            <FileText className="size-4 text-primary-accessible" aria-hidden="true" />
            <span>Memória de Cálculo &amp; Telemetria Derivada do Motor</span>
          </summary>

          <div className="mt-4 space-y-4 border-t border-border pt-4">
            {diagEntries.length > 0 ? (
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Métricas Físicas Derivadas
                </h3>
                <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {diagEntries.map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-md border border-border bg-background px-3 py-2"
                    >
                      <dt className="font-mono text-[11px] text-muted-foreground">{k}</dt>
                      <dd className="mt-0.5 break-words font-mono text-xs font-semibold text-foreground">
                        {formatDiagValue(v)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}

            {formulaRows.length > 0 ? (
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Fórmulas &amp; Passos do Motor Determinístico
                </h3>
                <ul className="space-y-1.5 font-mono text-xs">
                  {formulaRows.map((row) => (
                    <li
                      key={row.key}
                      className="rounded-md border border-border bg-background px-3 py-2 text-foreground"
                    >
                      <span className="font-semibold text-primary-accessible">{row.key}: </span>
                      <span className="break-words text-muted-foreground">{row.value}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </details>
      ) : null}
    </section>
  );
}
