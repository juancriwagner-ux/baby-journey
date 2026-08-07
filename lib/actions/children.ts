'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getFamilyContext } from '@/lib/data/family';

export type ActionResult = { ok: true } | { ok: false; error: string; code?: string };

const childSchema = z.object({
  name: z.string().trim().min(1, 'Ponle un nombre').max(60, 'El nombre es muy largo'),
  birth_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida')
    .refine((d) => {
      const date = new Date(`${d}T00:00:00`);
      const now = new Date();
      const tenYearsAgo = new Date(now.getFullYear() - 10, now.getMonth(), now.getDate());
      // Aceptamos fechas futuras: muchos padres crean el perfil durante el embarazo.
      const oneYearAhead = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
      return date >= tenYearsAgo && date <= oneYearAhead;
    }, 'Revisa la fecha de nacimiento'),
  gender: z.enum(['male', 'female', 'other']),
  avatar_emoji: z.string().min(1).max(8).default('👶'),
  birth_weight_kg: z.coerce.number().min(0.3).max(8).optional().nullable(),
  birth_height_cm: z.coerce.number().min(20).max(70).optional().nullable(),
});

function parseForm(formData: FormData) {
  return childSchema.safeParse({
    name: formData.get('name'),
    birth_date: formData.get('birth_date'),
    gender: formData.get('gender') ?? 'other',
    avatar_emoji: formData.get('avatar_emoji') || '👶',
    birth_weight_kg: formData.get('birth_weight_kg') || null,
    birth_height_cm: formData.get('birth_height_cm') || null,
  });
}

export async function createChild(formData: FormData): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' };

  const parsed = parseForm(formData);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from('children').insert({
    ...parsed.data,
    family_id: ctx.family.id,
    user_id: ctx.userId,
  });

  if (error) {
    // El trigger de la base de datos es quien realmente aplica el límite del
    // plan gratis, así que el mensaje se traduce aquí.
    if (error.message.includes('FREE_PLAN_CHILD_LIMIT')) {
      return {
        ok: false,
        code: 'FREE_PLAN_CHILD_LIMIT',
        error: 'El plan gratis incluye un hijo. Hazte Premium para agregar más.',
      };
    }
    return { ok: false, error: 'No pudimos guardar. Inténtalo de nuevo.' };
  }

  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function updateChild(childId: string, formData: FormData): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' };
  if (!ctx.children.some((c) => c.id === childId)) {
    return { ok: false, error: 'No encontramos a ese peque.' };
  }

  const parsed = parseForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  // RLS ya limita a la familia; el filtro por family_id es defensa en profundidad.
  const { error } = await supabase
    .from('children')
    .update(parsed.data)
    .eq('id', childId)
    .eq('family_id', ctx.family.id);

  if (error) return { ok: false, error: 'No pudimos guardar los cambios.' };

  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function deleteChild(childId: string): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' };

  const supabase = await createClient();
  const { error } = await supabase
    .from('children')
    .delete()
    .eq('id', childId)
    .eq('family_id', ctx.family.id);

  if (error) return { ok: false, error: 'No pudimos eliminarlo.' };

  revalidatePath('/', 'layout');
  return { ok: true };
}
