'use client';

import { useMemo, useState } from 'react';
import {
  MAX_AGE_MONTHS,
  REFERENCE_PERCENTILES,
  ageInMonths,
  formatPercentile,
  percentile,
  valueAtPercentile,
  type Indicator,
  type Sex,
} from '@/lib/growth/percentiles';
import { formatDateShort } from '@/lib/format';

export interface GrowthPoint {
  measuredAt: string;
  value: number;
}

const PAD = { top: 16, right: 16, bottom: 28, left: 38 };
const W = 340;
const H = 220;

/**
 * Curva de crecimiento contra los patrones de la OMS.
 *
 * Decisión de diseño: las bandas de percentiles NO son cinco series de
 * colores. Son contexto, así que van en gris neutro, de claro a oscuro hacia
 * el centro. La única serie con color es la del bebé — que es la que el padre
 * vino a mirar. Con una sola serie no hace falta caja de leyenda: el título
 * la nombra y el último punto va rotulado directo.
 */
export function GrowthChart({
  indicator,
  sex,
  birthDate,
  points,
  unit,
  label,
}: {
  indicator: Indicator;
  sex: Sex;
  birthDate: string;
  points: GrowthPoint[];
  unit: string;
  label: string;
}) {
  const [hover, setHover] = useState<number | null>(null);

  const data = useMemo(
    () =>
      points
        .map((p) => ({ ...p, months: ageInMonths(birthDate, p.measuredAt) }))
        .filter((p) => p.months >= 0 && p.months <= MAX_AGE_MONTHS)
        .sort((a, b) => a.months - b.months),
    [points, birthDate],
  );

  // El eje X cubre lo medido más un margen, con un mínimo de 12 meses para que
  // una sola medición no produzca un gráfico degenerado.
  const maxMonths = Math.min(
    MAX_AGE_MONTHS,
    Math.max(12, Math.ceil((data.at(-1)?.months ?? 0) + 2)),
  );

  const bands = useMemo(() => {
    const step = maxMonths / 48;
    const xs = Array.from({ length: 49 }, (_, i) => i * step);
    return REFERENCE_PERCENTILES.map((p) => ({
      p,
      values: xs.map((m) => ({ m, v: valueAtPercentile(indicator, sex, m, p) ?? 0 })),
    }));
  }, [indicator, sex, maxMonths]);

  const allRefValues = bands.flatMap((b) => b.values.map((v) => v.v));
  const yMin = Math.min(...allRefValues, ...data.map((d) => d.value));
  const yMax = Math.max(...allRefValues, ...data.map((d) => d.value));
  const yPad = (yMax - yMin) * 0.06;

  const x = (m: number) => PAD.left + (m / maxMonths) * (W - PAD.left - PAD.right);
  const y = (v: number) =>
    H - PAD.bottom - ((v - yMin + yPad) / (yMax - yMin + yPad * 2)) * (H - PAD.top - PAD.bottom);

  const bandPath = (lower: typeof bands[number], upper: typeof bands[number]) =>
    `${upper.values.map((pt, i) => `${i ? 'L' : 'M'}${x(pt.m).toFixed(1)},${y(pt.v).toFixed(1)}`).join('')}` +
    `${[...lower.values].reverse().map((pt) => `L${x(pt.m).toFixed(1)},${y(pt.v).toFixed(1)}`).join('')}Z`;

  const linePath = (b: typeof bands[number]) =>
    b.values.map((pt, i) => `${i ? 'L' : 'M'}${x(pt.m).toFixed(1)},${y(pt.v).toFixed(1)}`).join('');

  const dataPath = data.map((d, i) => `${i ? 'L' : 'M'}${x(d.months).toFixed(1)},${y(d.value).toFixed(1)}`).join('');

  const active = hover !== null ? data[hover] : null;
  const activePct = active ? percentile(indicator, sex, active.months, active.value) : null;
  const last = data.at(-1);

  if (data.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
        Anota su {label.toLowerCase()} y verás cómo se compara con los patrones de la OMS.
      </p>
    );
  }

  const yTicks = 4;

  return (
    <figure className="space-y-2">
      <figcaption className="flex items-baseline justify-between">
        <h3 className="text-sm font-medium">
          {label} de {sex === 'male' ? 'tu hijo' : sex === 'female' ? 'tu hija' : 'tu peque'}
        </h3>
        {last && (
          <p className="tabular text-xs text-muted-foreground">
            percentil {formatPercentile(percentile(indicator, sex, last.months, last.value))}
          </p>
        )}
      </figcaption>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card p-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full min-w-[300px]"
          role="img"
          aria-label={`Curva de ${label.toLowerCase()} comparada con los percentiles de la OMS`}
          onMouseLeave={() => setHover(null)}
        >
          {/* Bandas de referencia: gris neutro, más oscuro hacia el centro.
              Contexto, no identidad — por eso no llevan color. */}
          <path d={bandPath(bands[0], bands[4])} className="fill-muted-foreground/[0.07]" />
          <path d={bandPath(bands[1], bands[3])} className="fill-muted-foreground/[0.11]" />
          <path
            d={linePath(bands[2])}
            fill="none"
            className="stroke-muted-foreground/40"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          {/* Eje Y */}
          {Array.from({ length: yTicks + 1 }, (_, i) => {
            const v = yMin - yPad + ((yMax - yMin + yPad * 2) * i) / yTicks;
            return (
              <g key={i}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth="0.5" />
                <text x={PAD.left - 5} y={y(v) + 3} textAnchor="end" className="fill-muted-foreground text-[8px]">
                  {v.toFixed(v < 20 ? 1 : 0)}
                </text>
              </g>
            );
          })}

          {/* Eje X */}
          {Array.from({ length: 5 }, (_, i) => {
            const m = (maxMonths * i) / 4;
            return (
              <text key={i} x={x(m)} y={H - 10} textAnchor="middle" className="fill-muted-foreground text-[8px]">
                {Math.round(m)}m
              </text>
            );
          })}

          {/* La serie del bebé: 2px, el único trazo con color */}
          <path d={dataPath} fill="none" stroke="var(--chart-1)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

          {/* Cruz del hover */}
          {active && (
            <line
              x1={x(active.months)} x2={x(active.months)} y1={PAD.top} y2={H - PAD.bottom}
              className="stroke-foreground/25" strokeWidth="1"
            />
          )}

          {data.map((d, i) => (
            <g key={d.measuredAt}>
              {/* Área de toque más grande que el punto visible */}
              <circle
                cx={x(d.months)} cy={y(d.value)} r="12" fill="transparent"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                tabIndex={0}
                role="button"
                aria-label={`${formatDateShort(d.measuredAt)}: ${d.value} ${unit}`}
                className="cursor-pointer outline-none"
              />
              <circle
                cx={x(d.months)} cy={y(d.value)} r={hover === i ? 5.5 : 4}
                fill="var(--chart-1)"
                // Anillo del color de la superficie: separa el punto de la
                // línea y de las bandas cuando se solapan.
                className="stroke-card" strokeWidth="2"
              />
            </g>
          ))}

          {/* Rótulo directo en el último punto: reemplaza la caja de leyenda */}
          {last && !active && (
            <text
              x={Math.min(x(last.months) + 8, W - PAD.right)}
              y={y(last.value) - 8}
              textAnchor={x(last.months) > W - 60 ? 'end' : 'start'}
              className="fill-foreground text-[9px] font-semibold"
            >
              {last.value} {unit}
            </text>
          )}
        </svg>
      </div>

      {active && (
        <p role="status" className="tabular rounded-xl bg-muted px-3 py-2 text-xs">
          <span className="font-medium">{formatDateShort(active.measuredAt)}</span>
          {' · '}
          {active.value} {unit}
          {' · '}
          percentil {formatPercentile(activePct)}
        </p>
      )}

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Las bandas grises son los percentiles 3, 15, 50, 85 y 97 de la OMS. Son una
        referencia poblacional, no un diagnóstico: quien interpreta la curva es el pediatra.
      </p>
    </figure>
  );
}
