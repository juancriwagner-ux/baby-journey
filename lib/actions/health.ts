'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getFamilyContext } from '@/lib/data/family';
import type { ActionResult } from '@/lib/actions/children';

/** Confirma que el hijo pertenece a la familia del usuario. */
async function assertChild(childId: string) {
  const ctx = await getFamilyContext();
  if (!ctx) return { ctx: null, error: 'Tu sesión expiró. Vuelve a entrar.' as const };
  if (!ctx.children.some((c) => c.id === childId)) {
    return { ctx: null, error: 'No encontramos a ese peque.' as const };
  }
  return { ctx, error: null };
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida');

// ─── Visitas al doctor ──────────────────────────────────────────────────────

const visitSchema = z.object({
  visit_date: isoDate,
  visit_type: z.enum(['control', 'enfermedad', 'urgencia', 'especialista', 'vacunas', 'otro']),
  doctor_name: z.string().trim().max(120).optional().nullable(),
  clinic: z.string().trim().max(120).optional().nullable(),
  reason: z.string().trim().max(2000).optional().nullable(),
  diagnosis: z.string().trim().max(2000).optional().nullable(),
  indications: z.string().trim().max(4000).optional().nullable(),
  next_visit: isoDate.optional().nullable().or(z.literal('').transform(() => null)),
  notes: z.string().trim().max(4000).optional().nullable(),
});

function visitFrom(formData: FormData) {
  const value = (k: string) => {
    const v = formData.get(k);
    return typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
  };
  return visitSchema.safeParse({
    visit_date: formData.get('visit_date'),
    visit_type: formData.get('visit_type') ?? 'control',
    doctor_name: value('doctor_name'),
    clinic: value('clinic'),
    reason: value('reason'),
    diagnosis: value('diagnosis'),
    indications: value('indications'),
    next_visit: value('next_visit'),
    notes: value('notes'),
  });
}

export async function saveVisit(
  childId: string,
  formData: FormData,
  visitId?: string,
): Promise<ActionResult> {
  const { ctx, error: guard } = await assertChild(childId);
  if (!ctx) return { ok: false, error: guard! };

  const parsed = visitFrom(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const payload = { ...parsed.data, child_id: childId, family_id: ctx.family.id };

  const { error } = visitId
    ? await supabase.from('doctor_visits').update(payload).eq('id', visitId).eq('family_id', ctx.family.id)
    : await supabase.from('doctor_visits').insert({ ...payload, created_by: ctx.userId });

  if (error) return { ok: false, error: 'No pudimos guardar la visita.' };

  revalidatePath('/salud');
  revalidatePath('/inicio');
  return { ok: true };
}

export async function deleteVisit(visitId: string): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró.' };

  const supabase = await createClient();
  const { error } = await supabase
    .from('doctor_visits')
    .delete()
    .eq('id', visitId)
    .eq('family_id', ctx.family.id);

  if (error) return { ok: false, error: 'No pudimos eliminar la visita.' };
  revalidatePath('/salud');
  return { ok: true };
}

// ─── Mediciones ─────────────────────────────────────────────────────────────

const measurementSchema = z
  .object({
    measured_at: isoDate,
    weight_kg: z.coerce.number().min(0.3).max(60).optional().nullable(),
    height_cm: z.coerce.number().min(20).max(160).optional().nullable(),
    head_cm: z.coerce.number().min(20).max(70).optional().nullable(),
  })
  .refine((d) => d.weight_kg != null || d.height_cm != null || d.head_cm != null, {
    message: 'Anota al menos el peso o la talla',
  });

export async function saveMeasurement(childId: string, formData: FormData): Promise<ActionResult> {
  const { ctx, error: guard } = await assertChild(childId);
  if (!ctx) return { ok: false, error: guard! };

  const num = (k: string) => {
    const v = formData.get(k);
    return typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
  };

  const parsed = measurementSchema.safeParse({
    measured_at: formData.get('measured_at'),
    weight_kg: num('weight_kg'),
    height_cm: num('height_cm'),
    head_cm: num('head_cm'),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  // Una medición por día: si ya hay una, la reemplaza en vez de duplicarla.
  const { error } = await supabase.from('measurements').upsert(
    {
      ...parsed.data,
      child_id: childId,
      family_id: ctx.family.id,
      created_by: ctx.userId,
    },
    { onConflict: 'child_id,measured_at' },
  );

  if (error) return { ok: false, error: 'No pudimos guardar la medición.' };

  revalidatePath('/salud');
  revalidatePath('/inicio');
  return { ok: true };
}

export async function deleteMeasurement(id: string): Promise<ActionResult> {
  const ctx = await getFamilyContext();
  if (!ctx) return { ok: false, error: 'Tu sesión expiró.' };

  const supabase = await createClient();
  const { error } = await supabase.from('measurements').delete().eq('id', id).eq('family_id', ctx.family.id);
  if (error) return { ok: false, error: 'No pudimos eliminar la medición.' };

  revalidatePath('/salud');
  return { ok: true };
}

// ─── Vacunas ────────────────────────────────────────────────────────────────

export async function recordVaccination(
  childId: string,
  input: { scheduleId?: string | null; vaccine: string; doseLabel?: string | null; appliedAt: string; place?: string | null; lot?: string | null },
): Promise<ActionResult> {
  const { ctx, error: guard } = await assertChild(childId);
  if (!ctx) return { ok: false, error: guard! };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.appliedAt)) {
    return { ok: false, error: 'Fecha inválida' };
  }

  const supabase = await createClient();
  const { error } = await supabase.from('vaccinations').upsert(
    {
      child_id: childId,
      family_id: ctx.family.id,
      schedule_id: input.scheduleId ?? null,
      vaccine: input.vaccine.slice(0, 120),
      dose_label: input.doseLabel?.slice(0, 60) ?? null,
      applied_at: input.appliedAt,
      place: input.place?.slice(0, 120) ?? null,
      lot: input.lot?.slice(0, 60) ?? null,
      created_by: ctx.userId,
    },
    { onConflict: 'child_id,schedule_id' },
  );

  if (error) return { ok: false, error: 'No pudimos registrar la vacuna.' };

  revalidatePath('/salud');
  revalidatePath('/inicio');
  return { ok: true };
}

export async function undoVaccination(childId: string, scheduleId: string): Promise<ActionResult> {
  const { ctx, error: guard } = await assertChild(childId);
  if (!ctx) return { ok: false, error: guard! };

  const supabase = await createClient();
  const { error } = await supabase
    .from('vaccinations')
    .delete()
    .eq('child_id', childId)
    .eq('schedule_id', scheduleId)
    .eq('family_id', ctx.family.id);

  if (error) return { ok: false, error: 'No pudimos deshacer el registro.' };

  revalidatePath('/salud');
  return { ok: true };
}

// ─── Hitos ──────────────────────────────────────────────────────────────────

export async function recordMilestone(
  childId: string,
  input: { catalogId?: string | null; name: string; achievedAt: string; note?: string | null },
): Promise<ActionResult> {
  const { ctx, error: guard } = await assertChild(childId);
  if (!ctx) return { ok: false, error: guard! };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.achievedAt)) {
    return { ok: false, error: 'Fecha inválida' };
  }

  const supabase = await createClient();
  const { error } = await supabase.from('milestones').upsert(
    {
      child_id: childId,
      family_id: ctx.family.id,
      catalog_id: input.catalogId ?? null,
      name: input.name.slice(0, 120),
      achieved_at: input.achievedAt,
      note: input.note?.slice(0, 500) ?? null,
      created_by: ctx.userId,
    },
    { onConflict: 'child_id,catalog_id' },
  );

  if (error) return { ok: false, error: 'No pudimos guardar el hito.' };

  revalidatePath('/salud');
  revalidatePath('/inicio');
  return { ok: true };
}

export async function undoMilestone(childId: string, catalogId: string): Promise<ActionResult> {
  const { ctx, error: guard } = await assertChild(childId);
  if (!ctx) return { ok: false, error: guard! };

  const supabase = await createClient();
  const { error } = await supabase
    .from('milestones')
    .delete()
    .eq('child_id', childId)
    .eq('catalog_id', catalogId)
    .eq('family_id', ctx.family.id);

  if (error) return { ok: false, error: 'No pudimos deshacer el hito.' };

  revalidatePath('/salud');
  return { ok: true };
}
