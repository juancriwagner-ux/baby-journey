import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { ChildSwitcher } from '@/components/app/child-switcher';
import { HealthTabs } from '@/components/app/health-tabs';
import { getActiveChild, getFamilyContext } from '@/lib/data/family';
import { createClient } from '@/lib/supabase/server';
import type {
  DoctorVisit, Measurement, Milestone, MilestoneCatalogItem, Vaccination, VaccineScheduleRow,
} from '@/lib/types/database';

export const metadata: Metadata = {
  title: 'Salud · Primerizos',
  robots: { index: false },
};

export default async function SaludPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string; tab?: string }>;
}) {
  const ctx = await getFamilyContext();
  if (!ctx) redirect('/entrar');
  if (ctx.children.length === 0) redirect('/bienvenida');

  const { child: childId, tab } = await searchParams;
  const child = (await getActiveChild(ctx, childId)) ?? ctx.children[0];
  const supabase = await createClient();
  const scheduleKey =
    ctx.family.country_code === 'CL' ? 'CL' : ctx.family.country_code === 'ES' ? 'ES' : 'generic';

  const [visitsRes, measuresRes, scheduleRes, vaccinationsRes, catalogRes, milestonesRes] =
    await Promise.all([
      supabase.from('doctor_visits').select('*').eq('child_id', child.id).order('visit_date', { ascending: false }),
      supabase.from('measurements').select('*').eq('child_id', child.id).order('measured_at', { ascending: false }),
      supabase.from('vaccine_schedule').select('*').eq('schedule_key', scheduleKey).order('age_months').order('sort_order'),
      supabase.from('vaccinations').select('*').eq('child_id', child.id),
      supabase.from('milestones_catalog').select('*').order('sort_order'),
      supabase.from('milestones').select('*').eq('child_id', child.id),
    ]);

  return (
    <div className="space-y-5">
      <ChildSwitcher
        childrenList={ctx.children}
        activeId={child.id}
        basePath="/salud"
        extraParams={tab ? { tab } : undefined}
      />

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Salud de {child.name}</h1>
        <p className="text-sm text-muted-foreground">
          Su historial completo, siempre a mano cuando el doctor lo pida.
        </p>
      </header>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <HealthTabs
          child={child}
          visits={(visitsRes.data as DoctorVisit[] | null) ?? []}
          measurements={(measuresRes.data as Measurement[] | null) ?? []}
          schedule={(scheduleRes.data as VaccineScheduleRow[] | null) ?? []}
          vaccinations={(vaccinationsRes.data as Vaccination[] | null) ?? []}
          catalog={(catalogRes.data as MilestoneCatalogItem[] | null) ?? []}
          milestones={(milestonesRes.data as Milestone[] | null) ?? []}
        />
      </Suspense>
    </div>
  );
}
