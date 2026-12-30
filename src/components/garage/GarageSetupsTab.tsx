'use client';

import { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Download,
  ExternalLink,
  FileJson,
  Search,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  extractApiError,
  formatGarageDate,
  type GarageCar,
  type SetupSummary,
} from './types';

interface GarageSetupsTabProps {
  cars: GarageCar[];
  setups: SetupSummary[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (kind: 'status' | 'error', message: string) => void;
}

export function GarageSetupsTab({
  cars,
  setups,
  loading,
  onRefresh,
  onNotify,
}: GarageSetupsTabProps) {
  const idPrefix = useId();
  const [selectedCarId, setSelectedCarId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [exportingId, setExportingId] = useState<number | null>(null);
  const [setupToDelete, setSetupToDelete] = useState<SetupSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredSetups = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return setups.filter((setup) => {
      if (selectedCarId !== 'all') {
        if (selectedCarId === 'unlinked') {
          if (setup.carId !== null) return false;
        } else if (String(setup.carId) !== selectedCarId) {
          return false;
        }
      }
      if (!q) return true;
      return (
        setup.nomeSetup.toLowerCase().includes(q) ||
        (setup.nomeCarro || '').toLowerCase().includes(q) ||
        (setup.estiloPilotagem || '').toLowerCase().includes(q)
      );
    });
  }, [setups, selectedCarId, searchTerm]);

  const handleExportSetup = async (setup: SetupSummary) => {
    setExportingId(setup.id);
    try {
      const res = await fetch(`/api/v1/garage/setups/${setup.id}/export`, {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        onNotify('error', extractApiError(json, 'Não foi possível exportar o setup.'));
        return;
      }

      const blob = await res.blob();
      const safeName = setup.nomeSetup.replace(/[^a-z0-9_-]/gi, '_') || `setup_${setup.id}`;
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = `setup_${safeName}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);

      onNotify('status', `Setup "${setup.nomeSetup}" exportado em JSON.`);
    } catch {
      onNotify('error', 'Falha de conexão ao exportar o setup.');
    } finally {
      setExportingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!setupToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/v1/garage/setups/${setupToDelete.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok) {
        onNotify('error', extractApiError(json, 'Erro ao excluir setup.'));
        return;
      }
      onNotify('status', `Setup "${setupToDelete.nomeSetup}" removido da garagem.`);
      setSetupToDelete(null);
      await onRefresh();
    } catch {
      onNotify('error', 'Falha de conexão ao excluir setup.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Meus Setups</h2>
          <p className="text-sm text-muted-foreground">
            Filtre, abra diretamente na bancada de tunagem ou exporte suas configurações em JSON.
          </p>
        </div>

        <Link
          href="/workbench"
          className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          <Wrench className="size-4" aria-hidden="true" />
          Novo Setup na Bancada
        </Link>
      </div>

      {/* Filters */}
      <div className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-car-filter`} className="block text-sm font-medium text-foreground">
            Filtrar por carro
          </label>
          <select
            id={`${idPrefix}-car-filter`}
            value={selectedCarId}
            onChange={(e) => setSelectedCarId(e.target.value)}
            className="mt-1 min-h-10 w-full rounded-md border border-input-border bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value="all">Todos os carros ({setups.length})</option>
            {cars.map((car) => (
              <option key={car.id} value={String(car.id)}>
                {car.nome}
              </option>
            ))}
            <option value="unlinked">Sem carro vinculado</option>
          </select>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-setup-search`} className="block text-sm font-medium text-foreground">
            Buscar por nome, carro ou estilo
          </label>
          <div className="relative mt-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id={`${idPrefix}-setup-search`}
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Ex.: Circuito, Drift, Interlagos..."
              className="min-h-10 w-full rounded-md border border-input-border bg-background pl-9 pr-3 py-2 text-sm text-foreground"
            />
          </div>
        </div>
      </div>

      {/* List / Empty states */}
      {loading ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Carregando setups salvos...
        </div>
      ) : setups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center space-y-4">
          <FileJson className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Nenhum setup salvo na garagem
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Use a Bancada de Tunagem para calcular, ajustar e salvar seu primeiro setup.
            </p>
          </div>
          <Link
            href="/workbench"
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Wrench className="size-4" aria-hidden="true" />
            Abrir Bancada de Tunagem
          </Link>
        </div>
      ) : filteredSetups.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center space-y-3">
          <p className="text-sm text-muted-foreground">
            Nenhum setup corresponde aos filtros selecionados.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCarId('all');
              setSearchTerm('');
            }}
            className="inline-flex min-h-10 items-center rounded-md border border-input-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSetups.map((setup) => {
            const isExporting = exportingId === setup.id;
            return (
              <article
                key={setup.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-foreground">{setup.nomeSetup}</h3>
                    <span className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                      Score {setup.scoreFinal}/100
                    </span>
                    {setup.geradoPorIa ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary-accessible">
                        <Sparkles className="size-3" aria-hidden="true" />
                        IA
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <span>{setup.nomeCarro || 'Sem carro vinculado'}</span>
                    {' • '}
                    <span>{setup.estiloPilotagem || 'Circuito e Rua'}</span>
                    {' • '}
                    <span>Salvo em {formatGarageDate(setup.criadoEm)}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    href={`/workbench?setup=${encodeURIComponent(String(setup.id))}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90"
                  >
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                    Abrir na Bancada
                  </Link>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => void handleExportSetup(setup)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-input-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-60"
                  >
                    <Download className="size-3.5" aria-hidden="true" />
                    {isExporting ? 'Exportando...' : 'Exportar JSON'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupToDelete(setup)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 text-xs font-medium text-destructive hover:bg-destructive/20"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    Excluir
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(setupToDelete)}
        title="Excluir setup salvo?"
        description={
          setupToDelete
            ? `Tem certeza que deseja excluir o setup "${setupToDelete.nomeSetup}"? Esta ação não pode ser desfeita.`
            : ''
        }
        confirmLabel="Excluir setup"
        cancelLabel="Cancelar"
        variant="destructive"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setSetupToDelete(null)}
      />
    </div>
  );
}
