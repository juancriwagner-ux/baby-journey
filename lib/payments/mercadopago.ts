import { MercadoPagoConfig, PreApproval } from 'mercadopago';
import { pricingFor } from '@/lib/plan';
import type { CheckoutRequest, CheckoutResult, PaymentProvider, SubscriptionUpdate } from './provider';

function client() {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error('Falta MERCADOPAGO_ACCESS_TOKEN.');
  }
  return new MercadoPagoConfig({ accessToken });
}

/**
 * Mercado Pago — suscripciones vía `/preapproval`.
 *
 * Opera en Chile, Argentina, Brasil, Colombia, México, Perú y Uruguay, y
 * acepta débito Redcompra, que es como paga la mayoría en Chile.
 */
export const mercadoPago: PaymentProvider = {
  name: 'mercadopago',

  async createSubscription(request: CheckoutRequest): Promise<CheckoutResult> {
    const { currency, monthly, yearly } = pricingFor(request.countryCode);
    const isYearly = request.plan === 'premium_yearly';

    const preapproval = new PreApproval(client());

    const result = await preapproval.create({
      body: {
        reason: isYearly ? 'Primerizos Premium — anual' : 'Primerizos Premium — mensual',
        payer_email: request.email,
        back_url: `${request.siteUrl}/premium/gracias`,
        // `external_reference` es cómo el webhook sabe a qué familia pertenece
        // el cobro. Sin esto habría que buscar por correo, que es frágil.
        external_reference: `${request.familyId}:${request.plan}`,
        auto_recurring: {
          frequency: 1,
          frequency_type: isYearly ? 'years' : 'months',
          transaction_amount: isYearly ? yearly : monthly,
          currency_id: currency,
        },
        status: 'pending',
      },
    });

    const redirectUrl = result.init_point;
    if (!redirectUrl || !result.id) {
      throw new Error('Mercado Pago no devolvió un enlace de pago.');
    }

    return { redirectUrl, providerRef: String(result.id) };
  },

  async cancelSubscription(providerRef: string): Promise<void> {
    const preapproval = new PreApproval(client());
    await preapproval.update({ id: providerRef, body: { status: 'cancelled' } });
  },
};

/** Estados de Mercado Pago traducidos a los nuestros. */
const STATUS_MAP: Record<string, SubscriptionUpdate['status']> = {
  authorized: 'active',
  pending: 'pending',
  paused: 'paused',
  cancelled: 'cancelled',
};

/**
 * Consulta el estado real de una suscripción en Mercado Pago.
 *
 * El webhook solo trae un id: nunca confiamos en el cuerpo de la notificación
 * para decidir si alguien es premium. Cualquiera puede hacer POST a esa URL,
 * así que el estado se lee siempre desde la API con nuestro token.
 */
export async function fetchSubscriptionState(providerRef: string): Promise<SubscriptionUpdate | null> {
  try {
    const preapproval = new PreApproval(client());
    const result = await preapproval.get({ id: providerRef });

    if (!result?.status) return null;

    const status = STATUS_MAP[result.status] ?? 'pending';

    // `next_payment_date` es hasta cuándo está pagado el período vigente.
    const nextPayment = result.next_payment_date ?? null;

    return {
      providerRef,
      status,
      currentPeriodEnd: nextPayment ? new Date(nextPayment).toISOString() : null,
    };
  } catch {
    return null;
  }
}

/** Extrae familyId y plan de `external_reference`. */
export function parseExternalReference(reference: string | null | undefined) {
  if (!reference) return null;
  const [familyId, plan] = reference.split(':');
  if (!familyId || !plan) return null;
  if (plan !== 'premium_monthly' && plan !== 'premium_yearly') return null;
  return { familyId, plan };
}

export async function fetchExternalReference(providerRef: string): Promise<string | null> {
  try {
    const preapproval = new PreApproval(client());
    const result = await preapproval.get({ id: providerRef });
    return result?.external_reference ?? null;
  } catch {
    return null;
  }
}
