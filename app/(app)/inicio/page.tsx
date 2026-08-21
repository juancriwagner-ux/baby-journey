import { redirect } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Camera, CalendarCheck, ChevronRight, ListChecks, Ruler, Syringe } from 'lucide-react';
import { ChildSwitcher } from '@/components/app/child-switcher';
import { getActiveChild, getFamilyContext } from '@/lib/data/family';
import { createClient } from '@/lib/supabase/server';
import { ageInMonths, formatPercentile, percentile } from '@/lib/growth/percentiles';
import { describeAge, formatDate } from '@/lib/format';
import type { Measurement, VaccineScheduleRow, Vaccination } from '@/lib/types/database';

export const metadata: Metadata = {
  title: 'Inicio · Primerizos',
  robots: { index: false },
};

export default async function InicioPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string }>;
}) {
  const ctx = await getFamilyContext();
  if (!ctx) redirect('/entrar');
  if (ctx.children.length === 0) redirect('/bienvenida');

  const { child: childId } = await searchParams;
  const child = (await getActiveChild(ctx, childId)) ?? ctx.children[0];
  const supabase = await createClient();
  const months = ageInMonths(child.birth_date);
  const currentMonth = Math.max(0, Math.min(12, Math.floor(months)));

  const scheduleKey = ctx.family.country_code === 'CL' ? 'CL' : ctx.family.country_code === 'ES' ? 'ES' : 'generic';

  const [checklistRes, lastMeasureRes, scheduleRes, appliedRes, photoRes, visitRes] = await Promise.all([
    supabase.from('checklist_items').select('is_checked').eq('family_id', ctx.family.id),
    supabase.from('measurements').select('*').eq('child_id', child.id).order('measured_at', { ascending: false }).limit(1),
    supabase.from('vaccine_schedule').select('*').eq('schedule_key', scheduleKey).order('age_months').order('sort_order'),
    supabase.from('vaccinations').select('schedule_id').eq('child_id', child.id),
    supabase.from('photos').select('id').eq('child_id', child.id).eq('month', currentMonth).limit(1),
    supabase.from('doctor_visits').select('visit_date, visit_type, doctor_name').eq('child_id', child.id).order('visit_date', { ascending: false }).limit(1),
  ]);

  const checkedCount = (checklistRes.data ?? []).filter((i) => (i as { is_checked: boolean }).is_checked).length;
  const lastMeasure = (lastMeasureRes.data?.[0] as Measurement | undefined) ?? null;
  const schedule = (scheduleRes.data as VaccineScheduleRow[] | null) ?? [];
  const appliedIds = new Set(((appliedRes.data as Pick<Vaccination, 'schedule_id'>[] | null) ?? []).map((v) => v.schedule_id));
  const hasPhotoThisMonth = (photoRes.data ?? []).length > 0;
  const lastVisit = visitRes.data?.[0] as { visit_date: string; visit_type: string; doctor_name: string | null } | undefined;

  // La próxima vacuna pendiente: la primera del calendario que ya le toca o
  // que está por venir y todavía no está registrada.
  const nextVaccine = schedule.find((v) => !appliedIds.has(v.id));
  const overdueCount = schedule.filter((v) => !appliedIds.has(v.id) && v.age_months <= months).length;

  const weightPct = lastMeasure?.weight_kg
    ? percentile('wfa', child.gender, ageInMonths(child.birth_date, lastMeasure.measured_at), Number(lastMeasure.weight_kg))
    : null;

  const isUnborn = months < 0;

  return (
    <div className="space-y-6">
      <ChildSwitcher childrenList={ctx.children} activeId={child.id} basePath="/inicio" />

      {/* ─── Encabezado del peque ─────────────────────────────────────────── */}
      <section className="rounded-2xl bg-gradient-to-br from-primary/12 to-accent/40 p-5">
        <div className="flex items-center gap-4">
          <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-background text-3xl shadow-sm">
            {child.avatar_emoji}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight">{child.name}</h1>
            <p className="text-sm text-muted-foreground">{describeAge(child.birth_date)}</p>
          </div>
        </div>

        {isUnborn && (
          <p className="mt-4 rounded-xl bg-background/70 px-4 py-3 text-sm">
            Todavía viene en camino. Mientras tanto, ve marcando la lista de esenciales:
            es lo que más agradecerás tener listo.
          </p>
        )}
      </section>

      {/* ─── Lo que hay que hacer ahora ───────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground">Pendiente</h2>

        <div className="space-y-2.5">
          {overdueCount > 0 && (
            <ActionCard
              href="/salud?tab=vacunas"
              Icon={Syringe}
              tone="alert"
              title={overdueCount === 1 ? '1 vacuna por registrar' : `${overdueCount} vacunas por registrar`}
              subtitle={nextVaccine ? `La próxima: ${nextVaccine.vaccine}` : undefined}
            />
          )}

          {!isUnborn && !hasPhotoThisMonth && (
            <ActionCard
              href="/album"
              Icon={Camera}
              tone="primary"
              title={`Falta la foto de ${currentMonth === 0 ? 'recién nacido' : `${currentMonth} ${currentMonth === 1 ? 'mes' : 'meses'}`}`}
              subtitle="Una foto al mes y al año tienes el álbum listo"
            />
          )}

          {!lastMeasure && !isUnborn && (
            <ActionCard
              href="/salud?tab=medidas"
              Icon={Ruler}
              tone="default"
              title="Anota su peso y talla"
              subtitle="Te mostramos el percentil según los patrones de la OMS"
            />
          )}

          {overdueCount === 0 && hasPhotoThisMonth && lastMeasure && (
            <p className="rounded-xl bg-accent px-4 py-3.5 text-sm text-accent-foreground">
              Estás al día. Todo registrado este mes.
            </p>
          )}
        </div>
      </section>

      {/* ─── Resumen ──────────────────────────────────────────────────────── */}
      <section className="grid grid-cols-2 gap-3">
        <StatCard
          href="/lista"
          Icon={ListChecks}
          label="Esenciales listos"
          value={String(checkedCount)}
        />
        <StatCard
          href="/salud?tab=medidas"
          Icon={Ruler}
          label="Percentil de peso"
          value={weightPct !== null ? formatPercentile(weightPct) : '—'}
          hint={lastMeasure ? `${Number(lastMeasure.weight_kg ?? 0).toFixed(2)} kg` : 'Sin medidas aún'}
        />
      </section>

      {lastVisit && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">Última visita al doctor</h2>
          <Link
            href="/salud?tab=visitas"
            className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-foreground/20"
          >
            <CalendarCheck className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium capitalize">{lastVisit.visit_type}</p>
              <p className="truncate text-xs text-muted-foreground">
                {formatDate(lastVisit.visit_date)}
                {lastVisit.doctor_name ? ` · ${lastVisit.doctor_name}` : ''}
              </p>
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        </section>
      )}
    </div>
  );
}

function ActionCard({
  href, Icon, title, subtitle, tone,
}: {
  href: string;
  Icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
  tone: 'alert' | 'primary' | 'default';
}) {
  const tones = {
    alert: 'border-destructive/25 bg-destructive/5',
    primary: 'border-primary/25 bg-primary/5',
    default: 'border-border bg-card',
  };
  const iconTones = {
    alert: 'text-destructive',
    primary: 'text-primary',
    default: 'text-muted-foreground',
  };

  return (
    <Link
      href={href}
      className={`flex items-center gap-3.5 rounded-2xl border p-4 transition-colors hover:border-foreground/25 ${tones[tone]}`}
    >
      <Icon className={`size-5 shrink-0 ${iconTones[tone]}`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function StatCard({
  href, Icon, label, value, hint,
}: {
  href: string;
  Icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Link href={href} className="rounded-2xl border border-border bg-card p-4 transition-colors hover:border-foreground/20">
      <Icon className="size-5 text-muted-foreground" />
      <p className="tabular mt-3 text-2xl font-semibold">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground/80">{hint}</p>}
    </Link>
  );
}
