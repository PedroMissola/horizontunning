'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Car,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import { GarageCarsTab } from './GarageCarsTab';
import { GarageSetupsTab } from './GarageSetupsTab';
import { SetupComparePanel } from './SetupComparePanel';
import { extractApiError, type GarageCar, type SetupSummary } from './types';

type GarageTabId = 'cars' | 'setups' | 'compare';

const TABS: ReadonlyArray<{
  id: GarageTabId;
  label: string;
  icon: typeof Car;
}> = [
  { id: 'cars', label: 'Meus Carros', icon: Car },
  { id: 'setups', label: 'Meus Setups', icon: SlidersHorizontal },
  { id: 'compare', label: 'Comparar Setups', icon: ArrowLeftRight },
];

export function GarageClient() {
  const idPrefix = useId();
  const [activeTab, setActiveTab] = useState<GarageTabId>('cars');
  const [cars, setCars] = useState<GarageCar[]>([]);
  const [setups, setSetups] = useState<SetupSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ kind: 'status' | 'error'; message: string } | null>(
    null,
  );

  const tabRefs = useRef<Record<GarageTabId, HTMLButtonElement | null>>({
    cars: null,
    setups: null,
    compare: null,
  });

  const handleNotify = useCallback((kind: 'status' | 'error', message: string) => {
    setFeedback({ kind, message });
  }, []);

  const fetchGarageData = useCallback(async () => {
    setLoading(true);
    try {
      const [carsRes, setupsRes] = await Promise.all([
        fetch('/api/v1/garage/cars', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/v1/garage/setups', { credentials: 'include', cache: 'no-store' }),
      ]);

      const [carsJson, setupsJson] = (await Promise.all([
        carsRes.json().catch(() => null),
        setupsRes.json().catch(() => null),
      ])) as [
        { ok?: boolean; data?: GarageCar[] } | null,
        { ok?: boolean; data?: SetupSummary[] } | null,
      ];

      if (!carsRes.ok) {
        setFeedback({
          kind: 'error',
          message: extractApiError(carsJson, 'Não foi possível carregar os carros da garagem.'),
        });
      } else {
        setCars(Array.isArray(carsJson?.data) ? carsJson.data : []);
      }

      if (!setupsRes.ok) {
        setFeedback({
          kind: 'error',
          message: extractApiError(setupsJson, 'Não foi possível carregar os setups salvos.'),
        });
      } else {
        setSetups(Array.isArray(setupsJson?.data) ? setupsJson.data : []);
      }
    } catch {
      setFeedback({
        kind: 'error',
        message: 'Falha de conexão ao carregar dados da garagem.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchGarageData();
  }, [fetchGarageData]);

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TABS[nextIndex];
      setActiveTab(nextTab.id);
      tabRefs.current[nextTab.id]?.focus();
    }
  };

  return (
    <div className="space-y-6">
      {/* Persistent polite live region for feedback */}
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

      {/* Accessible Tablist */}
      <div
        role="tablist"
        aria-label="Seções da garagem privada"
        className="flex flex-wrap gap-2 border-b border-border pb-3"
      >
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          const Icon = tab.icon;
          const count =
            tab.id === 'cars' ? cars.length : tab.id === 'setups' ? setups.length : null;

          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`${idPrefix}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`${idPrefix}-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              className={`inline-flex min-h-10 items-center gap-2 rounded-md px-4 text-sm font-medium transition-colors ${
                isSelected
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-input-border bg-card text-foreground hover:bg-muted'
              }`}
            >
              <Icon className="size-4" aria-hidden="true" />
              <span>{tab.label}</span>
              {count !== null ? (
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-xs ${
                    isSelected
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div
        id={`${idPrefix}-panel-cars`}
        role="tabpanel"
        aria-labelledby={`${idPrefix}-tab-cars`}
        hidden={activeTab !== 'cars'}
      >
        {activeTab === 'cars' ? (
          <GarageCarsTab
            cars={cars}
            loading={loading}
            onRefresh={fetchGarageData}
            onNotify={handleNotify}
          />
        ) : null}
      </div>

      <div
        id={`${idPrefix}-panel-setups`}
        role="tabpanel"
        aria-labelledby={`${idPrefix}-tab-setups`}
        hidden={activeTab !== 'setups'}
      >
        {activeTab === 'setups' ? (
          <GarageSetupsTab
            cars={cars}
            setups={setups}
            loading={loading}
            onRefresh={fetchGarageData}
            onNotify={handleNotify}
          />
        ) : null}
      </div>

      <div
        id={`${idPrefix}-panel-compare`}
        role="tabpanel"
        aria-labelledby={`${idPrefix}-tab-compare`}
        hidden={activeTab !== 'compare'}
      >
        {activeTab === 'compare' ? (
          <SetupComparePanel setups={setups} loading={loading} onNotify={handleNotify} />
        ) : null}
      </div>
    </div>
  );
}
