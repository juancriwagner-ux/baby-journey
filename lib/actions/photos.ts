'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getFamilyContext } from '@/lib/data/family';
import type { ActionResult } from '@/lib/actions/children';

const registerSchema = z.object({
  childId: z.string().uuid(),
  month: z.number().int().min(0).max(12),
  storagePath: z.string().min(1).max(500),
  caption: z.string().trim().max(200).optional().nullable(),
});

/**
 * Registra en la base de datos una foto ya subida al bucket privado.
 *
 * El archivo se sube desde el navegador directo a Supabase Storage, no a
 * través de este servidor: una foto de 12 MB pasando por una función
 * serverless es lento, caro y choca con el límite de tamaño del cuerpo.
 */
export async function registerPhoto(input: z.infer<typeof registerSchema>): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' };

  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Datos de la foto inválidos.' };

  const { childId, month, storagePath, caption } = parsed.data;

  if (!ctx.children.some((c) => c.id === childId)) {
    return { ok: false, error: 'No encontramos a ese peque.' };
  }

  // La ruta debe empezar por la familia del usuario. Las políticas del bucket
  // ya lo exigen, pero validarlo aquí evita registrar filas que apuntan a
  // archivos que esta familia no puede leer.
  if (!storagePath.startsWith(`${ctx.family.id}/`)) {
    return { ok: false, error: 'Ruta de archivo inválida.' };
  }

  const supabase = await createClient();

  // Una foto por mes: si ya había una, la reemplaza y borra el archivo viejo.
  const { data: existing } = await supabase
    .from('photos')
    .select('id, storage_path')
    .eq('child_id', childId)
    .eq('month', month)
    .maybeSingle();

  if (existing) {
    const old = (existing as { id: string; storage_path: string | null }).storage_path;
    if (old && old !== storagePath) {
      await supabase.storage.from('baby-photos').remove([old]);
    }
    const { error } = await supabase
      .from('photos')
      .update({ storage_path: storagePath, caption: caption ?? null, is_legacy_public: false })
      .eq('id', (existing as { id: string }).id);
    if (error) return { ok: false, error: 'No pudimos guardar la foto.' };
  } else {
    const { error } = await supabase.from('photos').insert({
      family_id: ctx.family.id,
      child_id: childId,
      user_id: ctx.userId,
      month,
      storage_path: storagePath,
      caption: caption ?? null,
      taken_at: new Date().toISOString().slice(0, 10),
    });
    if (error) return { ok: false, error: 'No pudimos guardar la foto.' };
  }

  revalidatePath('/album');
  revalidatePath('/inicio');
  return { ok: true };
}

export async function deletePhoto(photoId: string): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró.' };

  const supabase = await createClient();
  const { data: photo } = await supabase
    .from('photos')
    .select('storage_path')
    .eq('id', photoId)
    .eq('family_id', ctx.family.id)
    .maybeSingle();

  const path = (photo as { storage_path: string | null } | null)?.storage_path;
  if (path) await supabase.storage.from('baby-photos').remove([path]);

  const { error } = await supabase.from('photos').delete().eq('id', photoId).eq('family_id', ctx.family.id);
  if (error) return { ok: false, error: 'No pudimos eliminar la foto.' };

  revalidatePath('/album');
  revalidatePath('/inicio');
  return { ok: true };
}
