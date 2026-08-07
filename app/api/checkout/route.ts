import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getFamilyContext } from '@/lib/data/family';
import { createAdminClient } from '@/lib/supabase/server';
import { mercadoPago } from '@/lib/payments/mercadopago';

const schema = z.object({ plan: z.enum(['premium_monthly', 'premium_yearly']) });

export async function POST(request: Request) {
  const ctx = await getFamilyContext();
  if (!ctx) return NextResponse.json({ error: 'Tu sesión expiró.' }, { status: 401 });

  // Solo el dueño de la cuenta paga; la pareja invitada hereda el plan.
  if (ctx.role !== 'owner') {
    return NextResponse.json(
      { error: 'Solo quien creó la cuenta puede gestionar la suscripción.' },
      { status: 403 },
    );
  }

  if (ctx.isPremium) {
    return NextResponse.json({ error: 'Ya tienes Premium activo.' }, { status: 409 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Plan inválido.' }, { status: 400 });

  if (!ctx.email) {
    return NextResponse.json(
      { error: 'Tu cuenta no tiene correo asociado.' },
      { status: 400 },
    );
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin;

  try {
    const { redirectUrl, providerRef } = await mercadoPago.createSubscription({
      familyId: ctx.family.id,
      userId: ctx.userId,
      email: ctx.email,
      plan: parsed.data.plan,
      countryCode: ctx.family.country_code,
      siteUrl,
    });

    // Se guarda en 'pending'. El webhook la pasa a 'active' cuando Mercado
    // Pago confirma el cobro — nunca antes.
    await createAdminClient()
      .from('subscriptions')
      .update({
        provider: 'mercadopago',
        provider_ref: providerRef,
        plan: parsed.data.plan,
        status: 'pending',
      })
      .eq('family_id', ctx.family.id);

    return NextResponse.json({ redirectUrl });
  } catch (error) {
    console.error('checkout error', error);
    return NextResponse.json(
      { error: 'No pudimos iniciar el pago. Inténtalo de nuevo.' },
      { status: 502 },
    );
  }
}
