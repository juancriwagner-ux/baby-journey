/**
 * Percentiles de crecimiento según los Patrones de Crecimiento Infantil de la
 * OMS (WHO Child Growth Standards, 0 a 60 meses).
 *
 * Los datos LMS de `who-lms.json` son los oficiales de la OMS, replicados por
 * el paquete R `zscorer` (nutriverse/zscorer, data-raw/wgsData.csv).
 *   wfa = weight-for-age (peso para la edad)
 *   hfa = height-for-age (talla para la edad)
 *
 * Método LMS (Cole & Green): la distribución de una medida antropométrica a
 * cada edad se resume en tres parámetros —L (asimetría), M (mediana) y
 * S (coeficiente de variación)— que la normalizan a una z estándar.
 */

import lms from './who-lms.json';

export type Indicator = 'wfa' | 'hfa';
export type Sex = 'male' | 'female' | 'other';

type LmsTriplet = [l: number, m: number, s: number];

const TABLES: Record<string, LmsTriplet[]> = lms as unknown as Record<string, LmsTriplet[]>;

export const MAX_AGE_MONTHS = 60;

/** Percentiles que dibujamos como curvas de referencia. */
export const REFERENCE_PERCENTILES = [3, 15, 50, 85, 97] as const;

function tableFor(indicator: Indicator, sex: Sex): LmsTriplet[] {
  // La OMS solo publica patrones para niño y niña. Para 'other' usamos el
  // patrón femenino y la app avisa que la referencia es aproximada.
  const suffix = sex === 'male' ? 'boys' : 'girls';
  return TABLES[`${indicator}_${suffix}`];
}

/**
 * Interpola L, M y S a una edad fraccionaria en meses.
 * La OMS tabula por mes entero; entre dos meses interpolamos linealmente,
 * que es la práctica habitual y el error es despreciable.
 */
function lmsAt(indicator: Indicator, sex: Sex, ageMonths: number): LmsTriplet | null {
  const table = tableFor(indicator, sex);
  if (!table || ageMonths < 0 || ageMonths > MAX_AGE_MONTHS) return null;

  const lower = Math.floor(ageMonths);
  const upper = Math.min(lower + 1, MAX_AGE_MONTHS);
  const frac = ageMonths - lower;

  const a = table[lower];
  const b = table[upper];
  if (!a || !b) return null;
  if (frac === 0) return a;

  return [
    a[0] + (b[0] - a[0]) * frac,
    a[1] + (b[1] - a[1]) * frac,
    a[2] + (b[2] - a[2]) * frac,
  ];
}

/** Valor de la medida en una z dada. Inversa de la transformación LMS. */
function valueAtZ([l, m, s]: LmsTriplet, z: number): number {
  return l === 0 ? m * Math.exp(s * z) : m * Math.pow(1 + l * s * z, 1 / l);
}

/**
 * Puntaje z de una medida.
 *
 * Fuera del rango ±3 la OMS reemplaza la fórmula LMS por una extrapolación
 * lineal, porque en las colas la curva se dispara y produce z absurdos
 * (WHO Child Growth Standards, capítulo de cálculo de puntajes z).
 */
export function zScore(
  indicator: Indicator,
  sex: Sex,
  ageMonths: number,
  value: number,
): number | null {
  const triplet = lmsAt(indicator, sex, ageMonths);
  if (!triplet || !Number.isFinite(value) || value <= 0) return null;

  const [l, m, s] = triplet;
  const raw = l === 0 ? Math.log(value / m) / s : (Math.pow(value / m, l) - 1) / (l * s);

  if (raw > 3) {
    const sd3 = valueAtZ(triplet, 3);
    const sd2 = valueAtZ(triplet, 2);
    return 3 + (value - sd3) / (sd3 - sd2);
  }
  if (raw < -3) {
    const sd3 = valueAtZ(triplet, -3);
    const sd2 = valueAtZ(triplet, -2);
    return -3 + (value - sd3) / (sd2 - sd3);
  }
  return raw;
}

/**
 * Función de distribución acumulada normal estándar.
 * Aproximación de Abramowitz & Stegun 7.1.26 — error < 1.5e-7, de sobra para
 * mostrar un percentil redondeado.
 */
function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

/** Percentil (0-100) de una medida. */
export function percentile(
  indicator: Indicator,
  sex: Sex,
  ageMonths: number,
  value: number,
): number | null {
  const z = zScore(indicator, sex, ageMonths, value);
  return z === null ? null : normalCdf(z) * 100;
}

/** Valor de la medida en un percentil dado — para dibujar las curvas guía. */
export function valueAtPercentile(
  indicator: Indicator,
  sex: Sex,
  ageMonths: number,
  p: number,
): number | null {
  const triplet = lmsAt(indicator, sex, ageMonths);
  if (!triplet) return null;
  return valueAtZ(triplet, probitApprox(p / 100));
}

/**
 * Inversa de la normal estándar (algoritmo de Acklam).
 * Solo la usamos con los percentiles fijos de referencia, nunca con las colas.
 */
function probitApprox(p: number): number {
  if (p <= 0 || p >= 1) return p <= 0 ? -Infinity : Infinity;

  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];

  const pLow = 0.02425;
  let q: number, r: number;

  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
           ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - pLow) {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
            ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  q = p - 0.5;
  r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
         (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/** Edad en meses (con decimales) entre el nacimiento y una fecha. */
export function ageInMonths(birthDate: string | Date, at: string | Date = new Date()): number {
  const birth = new Date(birthDate);
  const when = new Date(at);
  const days = (when.getTime() - birth.getTime()) / 86_400_000;
  return days / 30.4375; // media de días por mes en el calendario gregoriano
}

/**
 * Lectura en lenguaje humano de un percentil.
 *
 * Deliberadamente NO usa palabras clínicas como "desnutrición" u "obesidad":
 * la app no diagnostica. Cuando la medida se sale de rango, el mensaje empuja
 * a consultar al pediatra, que es la conducta correcta.
 */
export function interpretPercentile(p: number | null): { label: string; tone: 'ok' | 'watch' | 'consult' } {
  if (p === null) return { label: 'Sin referencia para esta edad', tone: 'watch' };
  if (p < 3)  return { label: 'Por debajo del rango esperado — conviene consultarlo', tone: 'consult' };
  if (p < 15) return { label: 'En el rango bajo de lo normal', tone: 'watch' };
  if (p <= 85) return { label: 'Dentro del rango esperado', tone: 'ok' };
  if (p <= 97) return { label: 'En el rango alto de lo normal', tone: 'watch' };
  return { label: 'Por encima del rango esperado — conviene consultarlo', tone: 'consult' };
}

/** Formatea el percentil como se muestra en pantalla. */
export function formatPercentile(p: number | null): string {
  if (p === null) return '—';
  if (p < 1) return '<1';
  if (p > 99) return '>99';
  return String(Math.round(p));
}
