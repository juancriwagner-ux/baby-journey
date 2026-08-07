import type { Plan } from '@/lib/types/database';

/**
 * Contrato de pasarela de pagos.
 *
 * Mercado Pago es la primera implementación porque Stripe no opera en Chile
 * (solo México y España en el mundo hispanohablante). Agregar Stripe el día
 * que se expanda a España o EE.UU. es escribir otro adaptador, no rehacer la
 * app: nada fuera de `lib/payments/` conoce al proveedor.
 */
export interface CheckoutRequest {
  familyId: string;
  userId: string;
  email: string;
  plan: Exclude<Plan, 'free'>;
  countryCode: string;
  siteUrl: string;
}

export interface CheckoutResult {
  /** URL a la que se manda al usuario para completar el pago. */
  redirectUrl: string;
  /** Identificador de la suscripción en el proveedor. */
  providerRef: string;
}

export interface PaymentProvider {
  readonly name: 'mercadopago' | 'stripe';
  createSubscription(request: CheckoutRequest): Promise<CheckoutResult>;
  cancelSubscription(providerRef: string): Promise<void>;
}

/** Estado normalizado que los webhooks escriben en `subscriptions`. */
export interface SubscriptionUpdate {
  providerRef: string;
  status: 'active' | 'pending' | 'paused' | 'cancelled' | 'past_due';
  currentPeriodEnd: string | null;
}
