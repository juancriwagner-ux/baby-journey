import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { fetchExternalReference, fetchSubscriptionState, parseExternalReference } from '@/lib/payments/mercadopago';

/**
 * Webhook de Mercado Pago.
 *
 * Dos reglas de las que depende que nadie se regale Premium:
 *
 * 1. La firma se verifica antes de mirar el cuerpo. Esta URL es pública.
 * 2. El cuerpo nunca decide nada. Solo se saca de él el id; el estado real se
 *    consulta a la API de Mercado Pago con nuestro token. Un atacante puede
 *    inventar un `{"status":"authorized"}`, pero no puede inventar el estado
 *    del lado de Mercado Pago.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();

  if (!verifySignature(request, raw)) {
    return NextResponse.json({ error: 'firma inválida' }, { status: 401 });
  }

  let payload: { type?: string; action?: string; data?: { id?: string } };
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'cuerpo inválido' }, { status: 400 });
  }

  const providerRef = payload.data?.id;
  if (!providerRef) {
    // Mercado Pago reenvía si no devolvemos 2xx. Un evento que no sabemos
    // procesar se acepta igual para que deje de reintentar.
    return NextResponse.json({ ok: true, ignored: 'sin id' });
  }

  const supabase = createAdminClient();
  const eventId = `${payload.type ?? payload.action ?? 'evento'}:${providerRef}`;

  // Entrega idempotente: el índice único de (provider, event_id) hace que un
  // reintento no vuelva a aplicar el mismo cambio.
  const { error: dupe } = await supabase
    .from('billing_events')
    .insert({ provider: 'mercadopago', event_id: eventId, event_type: payload.type ?? payload.action, payload });

  if (dupe?.code === '23505') {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  // Solo nos interesan los eventos de suscripción.
  const type = payload.type ?? payload.action ?? '';
  if (!type.includes('preapproval') && !type.includes('subscription')) {
    return NextResponse.json({ ok: true, ignored: type });
  }

  const state = await fetchSubscriptionState(providerRef);
  if (!state) {
    return NextResponse.json({ ok: true, ignored: 'sin estado' });
  }

  // Busca la familia por la suscripción ya registrada; si no está, cae al
  // external_reference que pusimos al crear el preapproval.
  const { data: existing } = await supabase
    .from('subscriptions')
    .select('family_id, plan')
    .eq('provider_ref', providerRef)
    .maybeSingle();

  let familyId = (existing as { family_id: string } | null)?.family_id ?? null;
  let plan = (existing as { plan: string } | null)?.plan ?? null;

  if (!familyId) {
    const reference = parseExternalReference(await fetchExternalReference(providerRef));
    if (!reference) {
      return NextResponse.json({ ok: true, ignored: 'sin familia' });
    }
    familyId = reference.familyId;
    plan = reference.plan;
  }

  await supabase
    .from('subscriptions')
    .update({
      provider: 'mercadopago',
      provider_ref: providerRef,
      status: state.status,
      current_period_end: state.currentPeriodEnd,
      // Al cancelar se vuelve al plan gratis, pero el acceso dura hasta que
      // termine el período ya pagado.
      plan: state.status === 'cancelled' ? 'free' : plan,
    })
    .eq('family_id', familyId);

  await supabase
    .from('billing_events')
    .update({ family_id: familyId })
    .eq('provider', 'mercadopago')
    .eq('event_id', eventId);

  return NextResponse.json({ ok: true });
}

/**
 * Verifica la cabecera `x-signature` de Mercado Pago.
 *
 * El manifiesto que se firma es `id:{data.id};request-id:{x-request-id};ts:{ts};`
 * con HMAC-SHA256 y el secreto del webhook.
 */
function verifySignature(request: NextRequest, raw: string): boolean {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;

  if (!secret) {
    // Sin secreto configurado no se puede verificar nada. En producción eso
    // es un fallo de configuración, no una razón para aceptar cualquier cosa.
    if (process.env.NODE_ENV === 'production') return false;
    console.warn('MERCADOPAGO_WEBHOOK_SECRET sin configurar: firma no verificada');
    return true;
  }

  const signature = request.headers.get('x-signature');
  const requestId = request.headers.get('x-request-id');
  if (!signature) return false;

  const parts = Object.fromEntries(
    signature.split(',').map((p) => {
      const [k, v] = p.split('=');
      return [k?.trim(), v?.trim()];
    }),
  );

  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  // Rechaza firmas viejas: sin esto, una petición capturada se puede reenviar
  // indefinidamente.
  const age = Math.abs(Date.now() / 1000 - Number(ts));
  if (!Number.isFinite(age) || age > 600) return false;

  let dataId: string | undefined;
  try {
    dataId = (JSON.parse(raw) as { data?: { id?: string } }).data?.id;
  } catch {
    return false;
  }
  if (!dataId) return false;

  const manifest = `id:${dataId};request-id:${requestId ?? ''};ts:${ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(v1, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
