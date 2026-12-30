'use client';

import type { EvaluateResponse } from './types';

interface TelemetryChartsProps {
  evaluation: EvaluateResponse | null;
  evaluating: boolean;
}

function scoreColorVar(score: number): string {
  if (score >= 80) return 'var(--success)';
  if (score >= 60) return 'var(--warning)';
  return 'var(--destructive)';
}

function scoreRatingLabel(score: number): string {
  if (score >= 90) return 'Excelente';
  if (score >= 80) return 'Equilibrado';
  if (score >= 65) return 'Aceitável';
  if (score >= 45) return 'Atenção';
  return 'Crítico';
}

export default function TelemetryCharts({
  evaluation,
  evaluating,
}: TelemetryChartsProps) {
  if (!evaluation) {
    return (
      <section
        aria-label="Gráficos de telemetria em tempo real"
        className="rounded-xl border border-border bg-card p-6 text-card-foreground"
      >
        <h2 className="text-lg font-semibold text-foreground">
          Telemetria em Tempo Real
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {evaluating
            ? 'Calculando avaliação física do setup...'
            : 'Clique em "Calcular Tunagem" ou edite os parâmetros para visualizar o score, balanço de eixos e curva de distribuição de rolagem.'}
        </p>
      </section>
    );
  }

  const overall = Math.max(0, Math.min(100, Math.round(evaluation.score.geral)));
  const overallColor = scoreColorVar(overall);
  const subsystemScores = evaluation.charts.subsystemScores || [];
  const balanceSeries = evaluation.charts.balanceSeries || [];
  const rollCurve = evaluation.charts.rollPenaltyCurve || [];

  // Semi-circle gauge geometry
  const gaugeRadius = 56;
  const gaugeCircumference = Math.PI * gaugeRadius;
  const gaugeDashOffset = gaugeCircumference * (1 - overall / 100);

  // Roll penalty curve SVG geometry
  const curveW = 420;
  const curveH = 190;
  const padL = 44;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = curveW - padL - padR;
  const plotH = curveH - padT - padB;

  const sortedCurve = [...rollCurve].sort((a, b) => a.delta - b.delta);
  const minDelta = -0.3;
  const maxDelta = 0.3;
  const minGrip = 0.65;
  const maxGrip = 1.02;

  const mapX = (delta: number) => {
    const clamped = Math.max(minDelta, Math.min(maxDelta, delta));
    return padL + ((clamped - minDelta) / (maxDelta - minDelta)) * plotW;
  };
  const mapY = (grip: number) => {
    const clamped = Math.max(minGrip, Math.min(maxGrip, grip));
    return padT + plotH - ((clamped - minGrip) / (maxGrip - minGrip)) * plotH;
  };

  const baseCurvePoints = sortedCurve.filter((p) => !p.atual);
  const polylineSource = baseCurvePoints.length >= 2 ? baseCurvePoints : sortedCurve;
  const polylinePoints = polylineSource
    .map((p) => `${mapX(p.delta).toFixed(1)},${mapY(p.gripFactor).toFixed(1)}`)
    .join(' ');

  const areaPoints =
    polylineSource.length >= 2
      ? `${mapX(polylineSource[0].delta).toFixed(1)},${(padT + plotH).toFixed(1)} ${polylinePoints} ${mapX(
          polylineSource[polylineSource.length - 1].delta,
        ).toFixed(1)},${(padT + plotH).toFixed(1)}`
      : '';

  const currentPoint = sortedCurve.find((p) => p.atual) ?? null;

  return (
    <section
      aria-label="Gráficos de telemetria em tempo real"
      className="space-y-4"
    >
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Chart 1: Overall Score Gauge + 8 Subsystem Bars */}
        <article className="rounded-xl border border-border bg-card p-5 text-card-foreground">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground">
              Score Geral &amp; Subsistemas
            </h2>
            <span
              className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-xs font-semibold"
              style={{ color: overallColor }}
            >
              {overall}/100 · {scoreRatingLabel(overall)}
            </span>
          </div>

          <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            {/* Gauge SVG */}
            <div className="shrink-0">
              <svg
                viewBox="0 0 140 90"
                className="h-28 w-40"
                role="img"
                aria-label={`Score geral do setup: ${overall} de 100 (${scoreRatingLabel(overall)})`}
              >
                <title>Score Geral: {overall} de 100</title>
                <path
                  d="M 14 76 A 56 56 0 0 1 126 76"
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M 14 76 A 56 56 0 0 1 126 76"
                  fill="none"
                  stroke={overallColor}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={gaugeCircumference}
                  strokeDashoffset={gaugeDashOffset}
                />
                <text
                  x="70"
                  y="62"
                  textAnchor="middle"
                  fill="var(--foreground)"
                  fontSize="24"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {overall}
                </text>
                <text
                  x="70"
                  y="80"
                  textAnchor="middle"
                  fill="var(--muted-foreground)"
                  fontSize="10"
                >
                  {scoreRatingLabel(overall)}
                </text>
              </svg>
            </div>

            {/* 8 Subsystem Horizontal Bars SVG */}
            <div className="w-full min-w-0 flex-1">
              <svg
                viewBox={`0 0 320 ${Math.max(1, subsystemScores.length) * 24 + 8}`}
                className="w-full"
                role="img"
                aria-label={`Pontuação por subsistema: ${subsystemScores
                  .map((s) => `${s.label} ${s.score}`)
                  .join(', ')}`}
              >
                <title>Pontuação dos 8 subsistemas de tunagem</title>
                {subsystemScores.map((item, idx) => {
                  const y = idx * 24 + 4;
                  const pct = Math.max(0, Math.min(100, item.score));
                  const barMaxW = 175;
                  const barW = (pct / 100) * barMaxW;
                  const fill = scoreColorVar(pct);
                  return (
                    <g key={item.subsistema} transform={`translate(0, ${y})`}>
                      <text
                        x="0"
                        y="13"
                        fill="var(--foreground)"
                        fontSize="11"
                        fontWeight="500"
                      >
                        {item.label}
                      </text>
                      <rect
                        x="102"
                        y="4"
                        width={barMaxW}
                        height="11"
                        rx="3"
                        fill="var(--muted)"
                      />
                      <rect
                        x="102"
                        y="4"
                        width={barW}
                        height="11"
                        rx="3"
                        fill={fill}
                      />
                      <text
                        x="316"
                        y="13"
                        textAnchor="end"
                        fill="var(--foreground)"
                        fontSize="11"
                        fontFamily="var(--font-mono)"
                      >
                        {Math.round(pct)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </article>

        {/* Chart 2: Front vs Rear Balance Series */}
        <article className="rounded-xl border border-border bg-card p-5 text-card-foreground">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground">
              Balanço Dianteiro vs. Traseiro
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span
                  className="inline-block size-2.5 rounded-xs"
                  style={{ backgroundColor: 'var(--primary)' }}
                  aria-hidden="true"
                />
                Dianteiro
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="inline-block size-2.5 rounded-xs"
                  style={{ backgroundColor: 'var(--muted-foreground)' }}
                  aria-hidden="true"
                />
                Traseiro
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="inline-block h-3 w-0.5"
                  style={{ backgroundColor: 'var(--success)' }}
                  aria-hidden="true"
                />
                Ideal
              </span>
            </div>
          </div>

          <div className="mt-4">
            <svg
              viewBox={`0 0 380 ${Math.max(1, balanceSeries.length) * 32 + 22}`}
              className="w-full"
              role="img"
              aria-label={`Balanço dianteiro e traseiro: ${balanceSeries
                .map(
                  (b) =>
                    `${b.subsistema} ${b.dianteiro.toFixed(1)}% dianteiro / ${b.traseiro.toFixed(
                      1,
                    )}% traseiro (ideal ${b.idealDianteiro.toFixed(1)}%)`,
                )
                .join('; ')}`}
            >
              <title>Balanço Dianteiro vs. Traseiro por subsistema</title>
              {/* 50% centerline */}
              <line
                x1="195"
                y1="0"
                x2="195"
                y2={Math.max(1, balanceSeries.length) * 32}
                stroke="var(--border)"
                strokeDasharray="3 3"
              />
              {balanceSeries.map((row, idx) => {
                const y = idx * 32 + 4;
                const barX = 95;
                const barW = 200;
                const frontPct = Math.max(0, Math.min(100, row.dianteiro));
                const idealPct = Math.max(0, Math.min(100, row.idealDianteiro));
                const frontW = (frontPct / 100) * barW;
                const idealX = barX + (idealPct / 100) * barW;

                return (
                  <g key={row.subsistema} transform={`translate(0, ${y})`}>
                    <text
                      x="0"
                      y="15"
                      fill="var(--foreground)"
                      fontSize="11"
                      fontWeight="500"
                    >
                      {row.subsistema}
                    </text>
                    {/* Rear full background */}
                    <rect
                      x={barX}
                      y="4"
                      width={barW}
                      height="14"
                      rx="3"
                      fill="var(--muted-foreground)"
                      fillOpacity="0.35"
                    />
                    {/* Front portion */}
                    <rect
                      x={barX}
                      y="4"
                      width={frontW}
                      height="14"
                      rx="3"
                      fill="var(--primary)"
                    />
                    {/* Ideal marker */}
                    <line
                      x1={idealX}
                      y1="1"
                      x2={idealX}
                      y2="21"
                      stroke="var(--success)"
                      strokeWidth="2.2"
                    />
                    <text
                      x="376"
                      y="15"
                      textAnchor="end"
                      fill="var(--foreground)"
                      fontSize="10.5"
                      fontFamily="var(--font-mono)"
                    >
                      {frontPct.toFixed(0)}/{(100 - frontPct).toFixed(0)}%
                    </text>
                  </g>
                );
              })}
              {/* Axis labels */}
              <text
                x="95"
                y={Math.max(1, balanceSeries.length) * 32 + 16}
                fill="var(--muted-foreground)"
                fontSize="9.5"
              >
                0% D
              </text>
              <text
                x="195"
                y={Math.max(1, balanceSeries.length) * 32 + 16}
                textAnchor="middle"
                fill="var(--muted-foreground)"
                fontSize="9.5"
              >
                50/50
              </text>
              <text
                x="295"
                y={Math.max(1, balanceSeries.length) * 32 + 16}
                textAnchor="end"
                fill="var(--muted-foreground)"
                fontSize="9.5"
              >
                100% D
              </text>
            </svg>
          </div>
        </article>
      </div>

      {/* Chart 3: Roll Penalty Curve */}
      <article className="rounded-xl border border-border bg-card p-5 text-card-foreground">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Curva de Distribuição de Rolagem &amp; Aderência Lateral
            </h2>
            <p className="text-xs text-muted-foreground">
              Sensibilidade de carga dos pneus conforme o desvio (Δ) da rigidez de rolagem dianteira
              em relação ao ideal.
            </p>
          </div>
          {currentPoint ? (
            <span className="rounded-md border border-border bg-background px-2.5 py-1 font-mono text-xs text-foreground">
              Setup atual: Δ {currentPoint.delta >= 0 ? '+' : ''}
              {(currentPoint.delta * 100).toFixed(1)}% · Grip{' '}
              {(currentPoint.gripFactor * 100).toFixed(1)}%
            </span>
          ) : null}
        </div>

        <div className="mt-3">
          <svg
            viewBox={`0 0 ${curveW} ${curveH}`}
            className="max-h-56 w-full"
            role="img"
            aria-label={
              currentPoint
                ? `Curva de penalidade de rolagem: setup atual com delta ${(
                    currentPoint.delta * 100
                  ).toFixed(1)}% e fator de aderência ${(currentPoint.gripFactor * 100).toFixed(1)}%`
                : 'Curva de penalidade de rolagem e aderência lateral'
            }
          >
            <title>Curva de Distribuição de Rolagem</title>
            {/* Horizontal gridlines */}
            {[0.7, 0.8, 0.9, 1.0].map((g) => {
              const y = mapY(g);
              return (
                <g key={g}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={curveW - padR}
                    y2={y}
                    stroke="var(--border)"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 6}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="var(--muted-foreground)"
                    fontSize="9.5"
                    fontFamily="var(--font-mono)"
                  >
                    {(g * 100).toFixed(0)}%
                  </text>
                </g>
              );
            })}

            {/* Centerline delta = 0 */}
            <line
              x1={mapX(0)}
              y1={padT}
              x2={mapX(0)}
              y2={padT + plotH}
              stroke="var(--success)"
              strokeDasharray="4 3"
              strokeOpacity="0.7"
            />

            {/* Area fill */}
            {areaPoints ? (
              <polygon
                points={areaPoints}
                fill="var(--primary)"
                fillOpacity="0.12"
              />
            ) : null}

            {/* Curve line */}
            {polylinePoints ? (
              <polyline
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                points={polylinePoints}
              />
            ) : null}

            {/* Current setup marker */}
            {currentPoint ? (
              <g>
                <line
                  x1={mapX(currentPoint.delta)}
                  y1={mapY(currentPoint.gripFactor)}
                  x2={mapX(currentPoint.delta)}
                  y2={padT + plotH}
                  stroke="var(--primary-accessible)"
                  strokeWidth="1.5"
                  strokeDasharray="2 2"
                />
                <circle
                  cx={mapX(currentPoint.delta)}
                  cy={mapY(currentPoint.gripFactor)}
                  r="6"
                  fill="var(--primary)"
                  stroke="var(--card)"
                  strokeWidth="2"
                />
              </g>
            ) : null}

            {/* X-axis labels */}
            <text
              x={padL}
              y={curveH - 10}
              fill="var(--muted-foreground)"
              fontSize="9.5"
            >
              -30% (Sobresterço)
            </text>
            <text
              x={mapX(0)}
              y={curveH - 10}
              textAnchor="middle"
              fill="var(--success)"
              fontSize="9.5"
              fontWeight="600"
            >
              0% (Neutro Ideal)
            </text>
            <text
              x={curveW - padR}
              y={curveH - 10}
              textAnchor="end"
              fill="var(--muted-foreground)"
              fontSize="9.5"
            >
              +30% (Substerço)
            </text>
          </svg>
        </div>
      </article>
    </section>
  );
}
