'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getFamilyContext } from '@/lib/data/family';
import type { ActionResult } from '@/lib/actions/children';

/**
 * Marca o desmarca un ítem de la lista de esenciales.
 *
 * La lista base vive en `essentials_catalog` y no se copia por usuario: en
 * `checklist_items` solo guardamos lo que la familia efectivamente tocó. Así
 * agregar un ítem nuevo al catálogo lo hace aparecer para todos, sin migrar
 * millones de filas.
 */
export async function toggleChecklistItem(
  itemName: string,
  category: string,
  checked: boolean,
  childId?: string | null,
): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' };

  const supabase = await createClient();
  const name = itemName.slice(0, 200);
  const child = childId ?? null;

  // No usamos upsert(onConflict) aquí a propósito: el índice único de esta
  // tabla es sobre COALESCE(child_id, ...), una expresión, y Postgres no
  // puede resolver un ON CONFLICT(columnas) contra un índice de expresión.
  // Buscar y luego insertar/actualizar es inmune a ese problema.
  let existingQuery = supabase
    .from('checklist_items')
    .select('id')
    .eq('family_id', ctx.family.id)
    .eq('item_name', name);
  existingQuery = child ? existingQuery.eq('child_id', child) : existingQuery.is('child_id', null);
  const { data: existing } = await existingQuery.maybeSingle();

  const { error } = existing
    ? await supabase.from('checklist_items').update({ is_checked: checked }).eq('id', existing.id)
    : await supabase.from('checklist_items').insert({
        family_id: ctx.family.id,
        user_id: ctx.userId,
        child_id: child,
        item_name: name,
        category: category.slice(0, 80),
        is_checked: checked,
      });

  if (error) return { ok: false, error: 'No pudimos guardar el cambio.' };

  revalidatePath('/lista');
  revalidatePath('/inicio');
  return { ok: true };
}

const customItemSchema = z.object({
  name: z.string().trim().min(1, 'Escribe qué necesitas').max(200),
  category: z.string().trim().min(1).max(80),
});

export async function addCustomItem(formData: FormData): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' };

  const parsed = customItemSchema.safeParse({
    name: formData.get('name'),
    category: formData.get('category') || 'Mis cosas',
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();

  const { data: existing } = await supabase
    .from('checklist_items')
    .select('id')
    .eq('family_id', ctx.family.id)
    .is('child_id', null)
    .eq('item_name', parsed.data.name)
    .maybeSingle();

  const { error } = existing
    ? await supabase
        .from('checklist_items')
        .update({ category: parsed.data.category, is_checked: false, is_custom: true })
        .eq('id', existing.id)
    : await supabase.from('checklist_items').insert({
        family_id: ctx.family.id,
        user_id: ctx.userId,
        item_name: parsed.data.name,
        category: parsed.data.category,
        is_checked: false,
        is_custom: true,
      });

  if (error) return { ok: false, error: 'No pudimos agregar el ítem.' };

  revalidatePath('/lista');
  return { ok: true };
}

export async function removeCustomItem(id: string): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró.' };

  const supabase = await createClient();
  const { error } = await supabase
    .from('checklist_items')
    .delete()
    .eq('id', id)
    .eq('family_id', ctx.family.id)
    .eq('is_custom', true);

  if (error) return { ok: false, error: 'No pudimos eliminar el ítem.' };

  revalidatePath('/lista');
  return { ok: true };
}
