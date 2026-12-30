'use client';

import { useId, useState } from 'react';
import { Bot, Check, Loader2, Shield, Sparkles, X } from 'lucide-react';
import {
  buildPipelineVehiclePayload,
  filterValidLimits,
  workbenchFetch,
  type LimitesMap,
  type LockMap,
  type PipelineResponse,
  type SetupValues,
  type TunerFieldMeta,
  type VehicleSpec,
} from './types';

interface AiAgentPanelProps {
  vehicle: VehicleSpec;
  setup: SetupValues;
  locks: LockMap;
  limites: LimitesMap;
  campos: TunerFieldMeta[];
  onApplyAiResult: (result: PipelineResponse) => void;
}

export default function AiAgentPanel({
  vehicle,
  setup,
  locks,
  limites,
  campos,
  onApplyAiResult,
}: AiAgentPanelProps) {
  const uid = useId();
  const [mode, setMode] = useState<'full' | 'agent'>('full');
  const [instrucao, setInstrucao] = useState('');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<PipelineResponse | null>(null);

  async function handleRunAgent(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRunning(true);
    try {
      const fieldsPayload: Record<string, { enabled: boolean; currentValue?: number }> = {};
      for (const field of campos) {
        const isLocked = field.computavel === false || Boolean(locks[field.chave]);
        const current = setup[field.chave];
        fieldsPayload[field.chave] = {
          enabled: !isLocked,
          ...(typeof current === 'number' && Number.isFinite(current)
            ? { currentValue: current }
            : {}),
        };
      }

      const res = await workbenchFetch<PipelineResponse>('/api/v1/agent/pipeline', {
        method: 'POST',
        body: JSON.stringify({
          vehicle: buildPipelineVehiclePayload(vehicle),
          fields: fieldsPayload,
          limites: filterValidLimits(limites),
          mode,
          instrucao: instrucao.trim(),
        }),
      });
      setProposal(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao executar o agente de IA.');
    } finally {
      setRunning(false);
    }
  }

  const changedItems = (proposal?.changelog || []).filter(
    (item) => item.before !== item.after && item.source !== 'locked',
  );

  return (
    <section
      aria-labelledby={`${uid}-title`}
      data-print-hide="true"
      className="space-y-4 rounded-xl border border-primary/40 bg-card p-5 text-card-foreground"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Bot className="size-5 text-primary-accessible" aria-hidden="true" />
          <h2 id={`${uid}-title`} className="text-base font-semibold text-foreground">
            Agente de Refinamento IA
          </h2>
          <span className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
            <Shield className="size-3" aria-hidden="true" />
            Admin Only
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Respeita todas as travas (Lock) da bancada e gera changelog com justificativa física.
        </p>
      </div>

      <form onSubmit={handleRunAgent} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor={`${uid}-mode`}
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Modo do Pipeline IA
            </label>
            <select
              id={`${uid}-mode`}
              value={mode}
              onChange={(e) => setMode(e.target.value as 'full' | 'agent')}
              className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
            >
              <option value="full">Completo (Motor Físico + Agente IA)</option>
              <option value="agent">Apenas Refinamento IA (sobre setup atual)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor={`${uid}-inst`}
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Instrução opcional para o engenheiro IA
            </label>
            <input
              id={`${uid}-inst`}
              type="text"
              maxLength={1500}
              value={instrucao}
              onChange={(e) => setInstrucao(e.target.value)}
              placeholder="Ex.: Mais estabilidade em curvas de alta e menos saída de traseira na retomada..."
              className="min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={running}
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {running ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="size-4" aria-hidden="true" />
            )}
            <span>{running ? 'Consultando Agente IA...' : 'Executar Refinamento IA'}</span>
          </button>
        </div>
      </form>

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {error}
        </p>
      ) : null}

      {proposal ? (
        <div className="space-y-3 rounded-lg border border-border bg-background p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Proposta pronta ({proposal.origem || 'agente'})
              </p>
              {proposal.modelo ? (
                <p className="font-mono text-[11px] text-muted-foreground">
                  Modelo: {proposal.modelo}
                </p>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onApplyAiResult(proposal);
                  setProposal(null);
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                <Check className="size-3.5" aria-hidden="true" />
                <span>Aplicar na Bancada</span>
              </button>
              <button
                type="button"
                onClick={() => setProposal(null)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-input-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
              >
                <X className="size-3.5" aria-hidden="true" />
                <span>Descartar</span>
              </button>
            </div>
          </div>

          {proposal.avisoApi ? (
            <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
              {proposal.avisoApi}
            </p>
          ) : null}

          {proposal.summary ? (
            <p className="text-xs leading-relaxed text-foreground">{proposal.summary}</p>
          ) : null}

          {changedItems.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Parâmetro</th>
                    <th className="py-2 pr-3 font-medium">Antes</th>
                    <th className="py-2 pr-3 font-medium">Depois</th>
                    <th className="py-2 pr-3 font-medium">Origem</th>
                    <th className="py-2 font-medium">Justificativa física</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {changedItems.map((item) => (
                    <tr key={item.field}>
                      <td className="py-2 pr-3 font-medium text-foreground">
                        {item.label || item.field}
                      </td>
                      <td className="py-2 pr-3 font-mono text-muted-foreground">
                        {item.before !== null && item.before !== undefined ? item.before : '—'}
                      </td>
                      <td className="py-2 pr-3 font-mono font-semibold text-primary-accessible">
                        {item.after !== null && item.after !== undefined ? item.after : '—'}{' '}
                        {item.unit || ''}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px] text-muted-foreground">
                        {item.source || 'agent'}
                      </td>
                      <td className="py-2 text-muted-foreground">
                        {item.reason || 'Ajuste de equilíbrio dinâmico'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Nenhuma alteração adicional sugerida além dos valores atuais.
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}
