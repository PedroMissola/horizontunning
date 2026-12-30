'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, CheckCircle2, Diff, Wrench } from 'lucide-react';
import {
  extractApiError,
  type SetupDetail,
  type SetupSummary,
  type TunerFieldMeta,
  type TunerGroup,
} from './types';

interface SetupComparePanelProps {
  setups: SetupSummary[];
  loading: boolean;
  onNotify: (kind: 'status' | 'error', message: string) => void;
}

function formatParamValue(
  val: number | string | boolean | null | undefined,
  dec: number,
  unit: string,
): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'number' && Number.isFinite(val)) {
    const formatted = Number.isInteger(dec) ? val.toFixed(dec) : String(val);
    return unit ? `${formatted} ${unit}` : formatted;
  }
  return String(val);
}

export function SetupComparePanel({ setups, loading, onNotify }: SetupComparePanelProps) {
  const idPrefix = useId();
  const [setupAId, setSetupAId] = useState<string>('');
  const [setupBId, setSetupBId] = useState<string>('');
  const [onlyDivergent, setOnlyDivergent] = useState<boolean>(true);

  const [groups, setGroups] = useState<TunerGroup[]>([]);
  const [fields, setFields] = useState<TunerFieldMeta[]>([]);
  const [detailsCache, setDetailsCache] = useState<Record<number, SetupDetail>>({});
  const [fetchingDetails, setFetchingDetails] = useState(false);

  // Auto-select first two setups when available
  useEffect(() => {
    if (setups.length >= 2) {
      setSetupAId((prev) =>
        prev && setups.some((s) => String(s.id) === prev) ? prev : String(setups[0].id),
      );
      setSetupBId((prev) =>
        prev && setups.some((s) => String(s.id) === prev) ? prev : String(setups[1].id),
      );
    } else {
      setSetupAId('');
      setSetupBId('');
    }
  }, [setups]);

  // Load dynamic field metadata from /api/v1/tuner/fields
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/v1/tuner/fields', {
          credentials: 'include',
          cache: 'no-store',
        });
        const json = (await res.json()) as {
          ok?: boolean;
          data?: { grupos?: TunerGroup[]; campos?: TunerFieldMeta[] };
        };
        if (active && res.ok && json.data) {
          setGroups(Array.isArray(json.data.grupos) ? json.data.grupos : []);
          setFields(Array.isArray(json.data.campos) ? json.data.campos : []);
        }
      } catch {
        if (active) {
          onNotify('error', 'Não foi possível carregar os metadados dos parâmetros.');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [onNotify]);

  // Fetch full details for selected setups if not cached
  useEffect(() => {
    const idsToFetch = [Number(setupAId), Number(setupBId)].filter(
      (id) => Number.isInteger(id) && id > 0 && !detailsCache[id],
    );
    const uniqueIds = Array.from(new Set(idsToFetch));
    if (uniqueIds.length === 0) return;

    let active = true;
    setFetchingDetails(true);
    (async () => {
      try {
        const fetchedEntries = await Promise.all(
          uniqueIds.map(async (id) => {
            const res = await fetch(`/api/v1/garage/setups/${id}`, {
              credentials: 'include',
              cache: 'no-store',
            });
            const json = (await res.json()) as { ok?: boolean; data?: SetupDetail };
            if (!res.ok || !json.data) {
              throw new Error(extractApiError(json, `Erro ao carregar setup #${id}.`));
            }
            return [id, json.data] as const;
          }),
        );

        if (active) {
          setDetailsCache((prev) => {
            const next = { ...prev };
            for (const [id, detail] of fetchedEntries) {
              next[id] = detail;
            }
            return next;
          });
        }
      } catch (err) {
        if (active) {
          onNotify('error', (err as Error).message || 'Erro ao carregar detalhes dos setups.');
        }
      } finally {
        if (active) setFetchingDetails(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [setupAId, setupBId, detailsCache, onNotify]);

  const detailA = setupAId ? detailsCache[Number(setupAId)] : undefined;
  const detailB = setupBId ? detailsCache[Number(setupBId)] : undefined;

  const groupLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of groups) {
      map.set(g.id, g.rotulo);
    }
    return map;
  }, [groups]);

  const comparisonRows = useMemo(() => {
    if (!detailA || !detailB) return [];
    const dadosA = detailA.dados || {};
    const dadosB = detailB.dados || {};

    return fields.map((field) => {
      const valA = dadosA[field.chave];
      const valB = dadosB[field.chave];
      const numA = typeof valA === 'number' ? valA : Number(valA);
      const numB = typeof valB === 'number' ? valB : Number(valB);
      const bothNumeric =
        valA !== null &&
        valA !== undefined &&
        valA !== '' &&
        valB !== null &&
        valB !== undefined &&
        valB !== '' &&
        Number.isFinite(numA) &&
        Number.isFinite(numB);

      const delta = bothNumeric ? Number((numB - numA).toFixed(Math.max(field.dec, 2))) : null;
      const isDivergent = bothNumeric ? Math.abs(numB - numA) > 1e-6 : valA !== valB;

      return {
        field,
        groupLabel: groupLabelMap.get(field.grupo) || field.grupo,
        valA,
        valB,
        delta,
        isDivergent,
      };
    });
  }, [detailA, detailB, fields, groupLabelMap]);

  const divergentCount = useMemo(
    () => comparisonRows.filter((row) => row.isDivergent).length,
    [comparisonRows],
  );

  const visibleRows = useMemo(
    () => (onlyDivergent ? comparisonRows.filter((row) => row.isDivergent) : comparisonRows),
    [comparisonRows, onlyDivergent],
  );

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        Carregando setups para comparação...
      </div>
    );
  }

  if (setups.length < 2) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center space-y-4">
        <ArrowLeftRight className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Salve pelo menos 2 setups para comparar
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            O comparador lado a lado exige ao menos dois setups salvos na sua garagem.
          </p>
        </div>
        <Link
          href="/workbench"
          className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          <Wrench className="size-4" aria-hidden="true" />
          Criar Setup na Bancada
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Comparar Setups</h2>
        <p className="text-sm text-muted-foreground">
          Selecione dois setups da sua garagem para inspecionar divergências parâmetro por
          parâmetro.
        </p>
      </div>

      {/* Selectors + Diff toggle */}
      <div className="grid gap-4 rounded-xl border border-border bg-card p-4 md:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-setup-a`} className="block text-sm font-medium text-foreground">
            Setup A (Referência)
          </label>
          <select
            id={`${idPrefix}-setup-a`}
            value={setupAId}
            onChange={(e) => setSetupAId(e.target.value)}
            className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {setups.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.nomeSetup} {s.nomeCarro ? `— ${s.nomeCarro}` : ''} (Score {s.scoreFinal})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-setup-b`} className="block text-sm font-medium text-foreground">
            Setup B (Comparado)
          </label>
          <select
            id={`${idPrefix}-setup-b`}
            value={setupBId}
            onChange={(e) => setSetupBId(e.target.value)}
            className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {setups.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.nomeSetup} {s.nomeCarro ? `— ${s.nomeCarro}` : ''} (Score {s.scoreFinal})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 md:col-span-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Diff className="size-4 text-primary-accessible" aria-hidden="true" />
            <span>
              <strong className="text-foreground">{divergentCount}</strong> de{' '}
              <strong className="text-foreground">{comparisonRows.length}</strong> parâmetros
              divergentes
            </span>
          </div>

          <div className="inline-flex rounded-lg border border-border bg-background p-1">
            <button
              type="button"
              aria-pressed={onlyDivergent}
              onClick={() => setOnlyDivergent(true)}
              className={`min-h-9 rounded-md px-3 text-xs font-medium transition-colors ${
                onlyDivergent
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Mostrar apenas divergentes
            </button>
            <button
              type="button"
              aria-pressed={!onlyDivergent}
              onClick={() => setOnlyDivergent(false)}
              className={`min-h-9 rounded-md px-3 text-xs font-medium transition-colors ${
                !onlyDivergent
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Mostrar todos
            </button>
          </div>
        </div>
      </div>

      {/* Diff Table */}
      {fetchingDetails ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Carregando parâmetros dos setups selecionados...
        </div>
      ) : !detailA || !detailB ? null : visibleRows.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center space-y-2">
          <CheckCircle2 className="mx-auto size-8 text-success" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">
            Nenhuma divergência encontrada entre os dois setups.
          </p>
          <p className="text-xs text-muted-foreground">
            Alternando para &ldquo;Mostrar todos&rdquo; você visualiza todos os parâmetros
            idênticos.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="visually-hidden">
              Comparação lado a lado entre {detailA.nomeSetup} e {detailB.nomeSetup}
            </caption>
            <thead>
              <tr className="border-b border-border bg-muted/60 text-xs uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="px-4 py-3 font-semibold">
                  Parâmetro
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {detailA.nomeSetup}
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {detailB.nomeSetup}
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Diferença (B − A)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibleRows.map(({ field, groupLabel, valA, valB, delta, isDivergent }) => (
                <tr
                  key={field.chave}
                  className={isDivergent ? 'bg-warning/10' : 'bg-card'}
                >
                  <th scope="row" className="px-4 py-3 font-medium text-foreground">
                    <div className="flex flex-col">
                      <span>{field.rotulo}</span>
                      <span className="text-xs font-normal text-muted-foreground">{groupLabel}</span>
                    </div>
                  </th>
                  <td className="px-4 py-3 font-mono text-xs text-foreground">
                    {formatParamValue(valA, field.dec, field.unidade)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-foreground">
                    {formatParamValue(valB, field.dec, field.unidade)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {isDivergent ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-warning/40 bg-warning/15 px-2 py-0.5 font-semibold text-foreground">
                        {delta !== null
                          ? `${delta > 0 ? '+' : ''}${delta.toFixed(field.dec)}${field.unidade ? ` ${field.unidade}` : ''}`
                          : 'Diferente'}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Igual</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
