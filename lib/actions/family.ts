'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getFamilyContext } from '@/lib/data/family';
import type { ActionResult } from '@/lib/actions/children';

/**
 * Crea un enlace de invitación para la pareja.
 *
 * El enlace lo comparte el usuario por donde quiera (WhatsApp, normalmente).
 * No mandamos correo: es una dependencia menos y el 100% de las parejas ya
 * están en el mismo chat.
 */
export async function createInvite(
  email: string,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' };
  if (ctx.role !== 'owner') {
    return { ok: false, error: 'Solo quien creó la cuenta puede invitar.' };
  }
  if (ctx.members.length >= 2) {
    return { ok: false, error: 'La cuenta ya está compartida con otra persona.' };
  }

  const parsed = z.string().email('Escribe un correo válido').safeParse(email.trim());
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  // 32 bytes de aleatoriedad criptográfica: el token es la única credencial
  // que protege el acceso a los datos del bebé, así que no puede ser adivinable.
  const token = crypto.randomBytes(32).toString('base64url');

  const supabase = await createClient();
  const { error } = await supabase.from('family_invites').insert({
    family_id: ctx.family.id,
    email: parsed.data,
    token,
    invited_by: ctx.userId,
  });

  if (error) return { ok: false, error: 'No pudimos crear la invitación.' };

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://primerizos.app';

  revalidatePath('/ajustes');
  return { ok: true, url: `${siteUrl}/invitacion/${token}` };
}

export async function revokeInvite(inviteId: string): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró.' };

  const supabase = await createClient();
  const { error } = await supabase
    .from('family_invites')
    .delete()
    .eq('id', inviteId)
    .eq('family_id', ctx.family.id);

  if (error) return { ok: false, error: 'No pudimos anular la invitación.' };

  revalidatePath('/ajustes');
  return { ok: true };
}

export async function removeMember(userId: string): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró.' };
  if (ctx.role !== 'owner') return { ok: false, error: 'Solo quien creó la cuenta puede hacer esto.' };
  if (userId === ctx.userId) return { ok: false, error: 'No puedes quitarte a ti mismo.' };

  const supabase = await createClient();
  const { error } = await supabase
    .from('family_members')
    .delete()
    .eq('family_id', ctx.family.id)
    .eq('user_id', userId);

  if (error) return { ok: false, error: 'No pudimos quitar a esa persona.' };

  revalidatePath('/ajustes');
  return { ok: true };
}

const COUNTRIES = ['CL', 'AR', 'MX', 'CO', 'PE', 'UY', 'ES'] as const;

export async function updateCountry(countryCode: string): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró.' };
  if (!COUNTRIES.includes(countryCode as (typeof COUNTRIES)[number])) {
    return { ok: false, error: 'País no soportado todavía.' };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('families')
    .update({ country_code: countryCode })
    .eq('id', ctx.family.id);

  if (error) return { ok: false, error: 'No pudimos cambiar el país.' };

  // El país decide el calendario de vacunas y los precios: hay que revalidar todo.
  revalidatePath('/', 'layout');
  return { ok: true };
}
