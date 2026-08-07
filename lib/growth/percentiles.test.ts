import { describe, expect, it } from 'vitest';
import {
  ageInMonths,
  formatPercentile,
  interpretPercentile,
  percentile,
  valueAtPercentile,
  zScore,
} from './percentiles';

/**
 * Los valores esperados salen de las tablas de puntaje z publicadas por la
 * OMS. Si estos tests fallan, la tabla LMS se corrompió o la fórmula cambió.
 */
describe('zScore contra las tablas oficiales de la OMS', () => {
  it('sitúa la mediana en z = 0', () => {
    expect(zScore('wfa', 'male', 12, 9.6479)!).toBeCloseTo(0, 3);
    expect(zScore('hfa', 'female', 12, 74.015)!).toBeCloseTo(0, 3);
    expect(zScore('wfa', 'male', 0, 3.3464)!).toBeCloseTo(0, 3);
  });

  it('reproduce los cortes de ±2 DE de peso para la edad (niño, 12 meses)', () => {
    // OMS: -2DE = 7.7 kg, +2DE = 12.0 kg
    expect(zScore('wfa', 'male', 12, 7.7)!).toBeCloseTo(-2, 1);
    expect(zScore('wfa', 'male', 12, 12.0)!).toBeCloseTo(2, 1);
  });

  it('reproduce los cortes de ±2 DE de talla para la edad (24 meses)', () => {
    // OMS, talla para la edad (de pie), niña: -2DE = 79.3 cm, +2DE = 92.2 cm.
    // Ojo: la tabla de longitud (acostado) da ~0,7 cm más a esta misma edad.
    expect(zScore('hfa', 'female', 24, 79.3)!).toBeCloseTo(-2, 1);
    expect(zScore('hfa', 'female', 24, 92.2)!).toBeCloseTo(2, 1);
    // Niño: mediana = 87.1 cm, -2DE = 81.0 cm
    expect(zScore('hfa', 'male', 24, 87.1)!).toBeCloseTo(0, 1);
    expect(zScore('hfa', 'male', 24, 81.0)!).toBeCloseTo(-2, 1);
  });

  it('extrapola linealmente más allá de ±3 DE en vez de dispararse', () => {
    // Un peso absurdamente bajo debe dar un z muy negativo pero finito.
    const z = zScore('wfa', 'male', 12, 4.0);
    expect(z).not.toBeNull();
    expect(Number.isFinite(z!)).toBe(true);
    expect(z!).toBeLessThan(-3);
    expect(z!).toBeGreaterThan(-20);
  });

  it('devuelve null fuera del rango cubierto por la OMS', () => {
    expect(zScore('wfa', 'male', 61, 20)).toBeNull();
    expect(zScore('wfa', 'male', -1, 3)).toBeNull();
    expect(zScore('wfa', 'male', 12, 0)).toBeNull();
  });
});

describe('percentile', () => {
  it('convierte la mediana en percentil 50', () => {
    expect(percentile('wfa', 'male', 12, 9.6479)!).toBeCloseTo(50, 1);
  });

  it('coloca -2 DE cerca del percentil 2,3', () => {
    expect(percentile('wfa', 'male', 12, 7.7)!).toBeGreaterThan(1.5);
    expect(percentile('wfa', 'male', 12, 7.7)!).toBeLessThan(3.5);
  });

  it('crece de forma monótona con el peso', () => {
    const light = percentile('wfa', 'female', 6, 6.5)!;
    const mid = percentile('wfa', 'female', 6, 7.3)!;
    const heavy = percentile('wfa', 'female', 6, 8.5)!;
    expect(light).toBeLessThan(mid);
    expect(mid).toBeLessThan(heavy);
  });
});

describe('valueAtPercentile', () => {
  it('es la inversa de percentile', () => {
    for (const p of [3, 15, 50, 85, 97]) {
      const value = valueAtPercentile('wfa', 'male', 9, p)!;
      expect(percentile('wfa', 'male', 9, value)!).toBeCloseTo(p, 0);
    }
  });

  it('genera curvas de referencia ordenadas', () => {
    const curve = [3, 15, 50, 85, 97].map((p) => valueAtPercentile('hfa', 'male', 18, p)!);
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i]).toBeGreaterThan(curve[i - 1]);
    }
  });
});

describe('interpolación entre meses', () => {
  it('produce un valor intermedio a los 6,5 meses', () => {
    const at6 = valueAtPercentile('wfa', 'male', 6, 50)!;
    const at7 = valueAtPercentile('wfa', 'male', 7, 50)!;
    const at65 = valueAtPercentile('wfa', 'male', 6.5, 50)!;
    expect(at65).toBeGreaterThan(at6);
    expect(at65).toBeLessThan(at7);
  });
});

describe('ageInMonths', () => {
  it('calcula un año como ~12 meses', () => {
    expect(ageInMonths('2025-01-15', '2026-01-15')).toBeCloseTo(12, 1);
  });

  it('da 0 el día de nacimiento', () => {
    expect(ageInMonths('2026-03-10', '2026-03-10')).toBe(0);
  });
});

describe('interpretPercentile', () => {
  it('no usa lenguaje diagnóstico y empuja a consultar en los extremos', () => {
    expect(interpretPercentile(50).tone).toBe('ok');
    expect(interpretPercentile(10).tone).toBe('watch');
    expect(interpretPercentile(1).tone).toBe('consult');
    expect(interpretPercentile(99).tone).toBe('consult');
    expect(interpretPercentile(null).label).toMatch(/Sin referencia/);
  });
});

describe('formatPercentile', () => {
  it('acota los extremos en vez de mostrar 0 o 100', () => {
    expect(formatPercentile(0.4)).toBe('<1');
    expect(formatPercentile(99.7)).toBe('>99');
    expect(formatPercentile(50.4)).toBe('50');
    expect(formatPercentile(null)).toBe('—');
  });
});
