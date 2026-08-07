import type { Plan, Subscription } from '@/lib/types/database';

/**
 * Reglas del plan gratis vs Premium.
 *
 * Este archivo describe los límites; NO los hace cumplir. Lo que de verdad
 * protege es el trigger `enforce_child_limit` en la base de datos y la
 * verificación del servidor al generar el álbum. Un límite que solo vive en el
 * frontend se salta abriendo la consola.
 */

export const PLAN_LIMITS = {
  free: {
    children: 1,
    albumWatermark: true,
    albumDpi: 96,
    albumLayouts: ['clasico'] as const,
    aiChecklistPerMonth: 1,
    socialCollage: true,
  },
  premium: {
    children: Infinity,
    albumWatermark: false,
    albumDpi: 300,
    albumLayouts: ['clasico', 'minimal', 'pastel', 'polaroid'] as const,
    aiChecklistPerMonth: 30,
    socialCollage: true,
  },
} as const;

export type PlanLimits = (typeof PLAN_LIMITS)['free'] | (typeof PLAN_LIMITS)['premium'];

export function isPremiumPlan(plan: Plan): boolean {
  return plan === 'premium_monthly' || plan === 'premium_yearly';
}

/**
 * Una suscripción cuenta como premium solo si está activa Y el período no
 * venció. Un `status: 'active'` con `current_period_end` en el pasado
 * significa que el webhook de baja no llegó — no le damos el beneficio.
 */
export function isSubscriptionActive(sub: Pick<Subscription, 'plan' | 'status' | 'current_period_end'> | null): boolean {
  if (!sub || !isPremiumPlan(sub.plan) || sub.status !== 'active') return false;
  if (!sub.current_period_end) return true;
  return new Date(sub.current_period_end).getTime() > Date.now();
}

export function limitsFor(sub: Pick<Subscription, 'plan' | 'status' | 'current_period_end'> | null): PlanLimits {
  return isSubscriptionActive(sub) ? PLAN_LIMITS.premium : PLAN_LIMITS.free;
}

/** Precios por país, en la unidad menor de cada moneda. */
export const PRICING: Record<string, { currency: string; monthly: number; yearly: number; symbol: string }> = {
  CL: { currency: 'CLP', monthly: 2990,  yearly: 17900, symbol: '$' },
  AR: { currency: 'ARS', monthly: 3500,  yearly: 21000, symbol: '$' },
  MX: { currency: 'MXN', monthly: 59,    yearly: 354,   symbol: '$' },
  CO: { currency: 'COP', monthly: 12900, yearly: 77400, symbol: '$' },
  PE: { currency: 'PEN', monthly: 12,    yearly: 72,    symbol: 'S/' },
  UY: { currency: 'UYU', monthly: 130,   yearly: 780,   symbol: '$' },
  ES: { currency: 'EUR', monthly: 3,     yearly: 18,    symbol: '€' },
};

export function pricingFor(countryCode: string) {
  return PRICING[countryCode] ?? PRICING.CL;
}

export function formatPrice(amount: number, countryCode: string): string {
  const { currency } = pricingFor(countryCode);
  const locale = countryCode === 'ES' ? 'es-ES' : `es-${countryCode}`;
  // CLP y COP no usan decimales; el resto sí.
  const zeroDecimal = ['CLP', 'COP', 'ARS', 'UYU'].includes(currency);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: zeroDecimal ? 0 : 2,
      maximumFractionDigits: zeroDecimal ? 0 : 2,
    }).format(amount);
  } catch {
    return `${pricingFor(countryCode).symbol}${amount.toLocaleString('es')}`;
  }
}

/** Ahorro del plan anual frente a pagar 12 meses sueltos. */
export function yearlySavingsPercent(countryCode: string): number {
  const { monthly, yearly } = pricingFor(countryCode);
  return Math.round((1 - yearly / (monthly * 12)) * 100);
}
