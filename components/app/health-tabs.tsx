'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, Loader2, Plus, Ruler, Stethoscope, Syringe, Trash2, Trophy, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { GrowthChart } from '@/components/app/growth-chart';
import {
  deleteMeasurement, deleteVisit, recordMilestone, recordVaccination,
  saveMeasurement, saveVisit, undoMilestone, undoVaccination,
} from '@/lib/actions/health';
import type { ActionResult } from '@/lib/actions/children';
import { ageInMonths, formatPercentile, percentile } from '@/lib/growth/percentiles';
import { describeAge, formatDate, formatDateShort, todayIso } from '@/lib/format';
import type {
  Child, DoctorVisit, Measurement, Milestone, MilestoneCatalogItem,
  Vaccination, VaccineScheduleRow, VisitType,
} from '@/lib/types/database';
import { cn } from '@/lib/utils';

type Tab = 'visitas' | 'medidas' | 'vacunas' | 'hitos';

const TABS = [
  { id: 'visitas' as const, label: 'Visitas', Icon: Stethoscope },
  { id: 'medidas' as const, label: 'Medidas', Icon: Ruler },
  { id: 'vacunas' as const, label: 'Vacunas', Icon: Syringe },
  { id: 'hitos' as const, label: 'Hitos', Icon: Trophy },
];

const VISIT_TYPES: Array<{ value: VisitType; label: string }> = [
  { value: 'control', label: 'Control sano' },
  { value: 'enfermedad', label: 'Enfermedad' },
  { value: 'urgencia', label: 'Urgencia' },
  { value: 'especialista', label: 'Especialista' },
  { value: 'vacunas', label: 'Vacunas' },
  { value: 'otro', label: 'Otro' },
];

export function HealthTabs({
  child, visits, measurements, schedule, vaccinations, catalog, milestones,
}: {
  child: Child;
  visits: DoctorVisit[];
  measurements: Measurement[];
  schedule: VaccineScheduleRow[];
  vaccinations: Vaccination[];
  catalog: MilestoneCatalogItem[];
  milestones: Milestone[];
}) {
  const params = useSearchParams();
  const initial = (params.get('tab') as Tab) ?? 'visitas';
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.id === initial) ? initial : 'visitas');

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Secciones de salud" className="flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              'flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors',
              tab === id
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:border-foreground/25',
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'visitas' && <VisitsPanel child={child} visits={visits} />}
      {tab === 'medidas' && <MeasurementsPanel child={child} measurements={measurements} />}
      {tab === 'vacunas' && <VaccinesPanel child={child} schedule={schedule} vaccinations={vaccinations} />}
      {tab === 'hitos' && <MilestonesPanel child={child} catalog={catalog} milestones={milestones} />}
    </div>
  );
}

// ─── Visitas al doctor ──────────────────────────────────────────────────────

function VisitsPanel({ child, visits }: { child: Child; visits: DoctorVisit[] }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const router = useRouter();

  return (
    <div className="space-y-4">
      {!open ? (
        <Button onClick={() => setOpen(true)} className="h-12 w-full gap-2 rounded-xl">
          <Plus className="size-4" />
          Anotar una visita
        </Button>
      ) : (
        <form
          action={(formData) =>
            startTransition(async () => {
              const result = await saveVisit(child.id, formData);
              if (result.ok) { setOpen(false); setError(''); router.refresh(); }
              else setError(result.error);
            })
          }
          className="space-y-3 rounded-2xl border border-border bg-card p-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Nueva visita</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="Cancelar" className="rounded-lg p-1 text-muted-foreground hover:text-foreground">
              <X className="size-4" />
            </button>
          </div>

          <Labeled label="Fecha">
            <Input name="visit_date" type="date" required defaultValue={todayIso()} className="h-11 rounded-xl" />
          </Labeled>

          <Labeled label="Tipo">
            <select name="visit_type" defaultValue="control" className="h-11 w-full rounded-xl border border-input bg-transparent px-3 text-sm">
              {VISIT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Labeled>

          <div className="grid grid-cols-2 gap-3">
            <Labeled label="Médico"><Input name="doctor_name" maxLength={120} className="h-11 rounded-xl" /></Labeled>
            <Labeled label="Lugar"><Input name="clinic" maxLength={120} className="h-11 rounded-xl" /></Labeled>
          </div>

          <Labeled label="Motivo de la consulta">
            <textarea name="reason" rows={2} maxLength={2000} className="w-full rounded-xl border border-input bg-transparent p-3 text-sm" />
          </Labeled>
          <Labeled label="Diagnóstico">
            <textarea name="diagnosis" rows={2} maxLength={2000} className="w-full rounded-xl border border-input bg-transparent p-3 text-sm" />
          </Labeled>
          <Labeled label="Indicaciones">
            <textarea name="indications" rows={3} maxLength={4000} placeholder="Medicamentos, dosis, cuidados…" className="w-full rounded-xl border border-input bg-transparent p-3 text-sm" />
          </Labeled>
          <Labeled label="Próximo control">
            <Input name="next_visit" type="date" className="h-11 rounded-xl" />
          </Labeled>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          <Button type="submit" disabled={pending} className="h-11 w-full rounded-xl">
            {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Guardar visita
          </Button>
        </form>
      )}

      {visits.length === 0 ? (
        <EmptyState text="Todavía no hay visitas anotadas. Guarda la próxima y tendrás todo el historial a mano cuando el pediatra lo pida." />
      ) : (
        <ul className="space-y-3">
          {visits.map((v) => (
            <li key={v.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold capitalize">
                    {VISIT_TYPES.find((t) => t.value === v.visit_type)?.label ?? v.visit_type}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(v.visit_date)} · {describeAge(child.birth_date, new Date(`${v.visit_date}T12:00:00`))}
                  </p>
                </div>
                <DeleteButton onDelete={() => deleteVisit(v.id)} label="Eliminar visita" />
              </div>

              {(v.doctor_name || v.clinic) && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {[v.doctor_name, v.clinic].filter(Boolean).join(' · ')}
                </p>
              )}

              <dl className="mt-3 space-y-2 text-sm">
                {v.reason && <Row term="Motivo" desc={v.reason} />}
                {v.diagnosis && <Row term="Diagnóstico" desc={v.diagnosis} />}
                {v.indications && <Row term="Indicaciones" desc={v.indications} />}
              </dl>

              {v.next_visit && (
                <p className="mt-3 rounded-xl bg-accent px-3 py-2 text-xs text-accent-foreground">
                  Próximo control: {formatDate(v.next_visit)}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ─── Medidas y percentiles ──────────────────────────────────────────────────

function MeasurementsPanel({ child, measurements }: { child: Child; measurements: Measurement[] }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const router = useRouter();

  const weightPoints = measurements
    .filter((m) => m.weight_kg != null)
    .map((m) => ({ measuredAt: m.measured_at, value: Number(m.weight_kg) }));
  const heightPoints = measurements
    .filter((m) => m.height_cm != null)
    .map((m) => ({ measuredAt: m.measured_at, value: Number(m.height_cm) }));

  return (
    <div className="space-y-5">
      <form
        action={(formData) =>
          startTransition(async () => {
            const result = await saveMeasurement(child.id, formData);
            if (result.ok) { setError(''); router.refresh(); }
            else setError(result.error);
          })
        }
        className="space-y-3 rounded-2xl border border-border bg-card p-4"
      >
        <h2 className="text-sm font-semibold">Anotar una medición</h2>
        <Labeled label="Fecha">
          <Input name="measured_at" type="date" required defaultValue={todayIso()} className="h-11 rounded-xl" />
        </Labeled>
        <div className="grid grid-cols-3 gap-2">
          <Labeled label="Peso (kg)">
            <Input name="weight_kg" type="number" step="0.01" min="0.3" max="60" placeholder="7.20" className="h-11 rounded-xl" />
          </Labeled>
          <Labeled label="Talla (cm)">
            <Input name="height_cm" type="number" step="0.1" min="20" max="160" placeholder="68.0" className="h-11 rounded-xl" />
          </Labeled>
          <Labeled label="Cabeza (cm)">
            <Input name="head_cm" type="number" step="0.1" min="20" max="70" placeholder="43.5" className="h-11 rounded-xl" />
          </Labeled>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={pending} className="h-11 w-full rounded-xl">
          {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
          Guardar
        </Button>
      </form>

      <GrowthChart indicator="wfa" sex={child.gender} birthDate={child.birth_date} points={weightPoints} unit="kg" label="Peso" />
      <GrowthChart indicator="hfa" sex={child.gender} birthDate={child.birth_date} points={heightPoints} unit="cm" label="Talla" />

      {/* La tabla es la vista accesible del gráfico: mismos datos, sin depender del color */}
      {measurements.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-medium">Todas las mediciones</h3>
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                  <th scope="col" className="p-3 font-medium">Fecha</th>
                  <th scope="col" className="p-3 font-medium">Peso</th>
                  <th scope="col" className="p-3 font-medium">Pc.</th>
                  <th scope="col" className="p-3 font-medium">Talla</th>
                  <th scope="col" className="p-3 font-medium">Pc.</th>
                  <th scope="col" className="p-3" />
                </tr>
              </thead>
              <tbody>
                {measurements.map((m) => {
                  const months = ageInMonths(child.birth_date, m.measured_at);
                  const wp = m.weight_kg != null ? percentile('wfa', child.gender, months, Number(m.weight_kg)) : null;
                  const hp = m.height_cm != null ? percentile('hfa', child.gender, months, Number(m.height_cm)) : null;
                  return (
                    <tr key={m.id} className="border-b border-border last:border-0">
                      <td className="p-3 text-xs">{formatDateShort(m.measured_at)}</td>
                      <td className="tabular p-3">{m.weight_kg != null ? `${Number(m.weight_kg).toFixed(2)} kg` : '—'}</td>
                      <td className="tabular p-3 text-xs text-muted-foreground">{formatPercentile(wp)}</td>
                      <td className="tabular p-3">{m.height_cm != null ? `${Number(m.height_cm).toFixed(1)} cm` : '—'}</td>
                      <td className="tabular p-3 text-xs text-muted-foreground">{formatPercentile(hp)}</td>
                      <td className="p-2"><DeleteButton onDelete={() => deleteMeasurement(m.id)} label="Eliminar medición" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

// ─── Vacunas ────────────────────────────────────────────────────────────────

function VaccinesPanel({
  child, schedule, vaccinations,
}: {
  child: Child;
  schedule: VaccineScheduleRow[];
  vaccinations: Vaccination[];
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  // useOptimistic hace que el check responda al instante en vez de esperar
  // el round-trip al servidor. Si la escritura falla, React revierte solo
  // porque revalidatePath nunca corrió y las props no cambiaron.
  const [optimisticVaccinations, applyOptimistic] = useOptimistic(
    vaccinations,
    (state: Vaccination[], action: { row: VaccineScheduleRow; applied: boolean }) =>
      action.applied
        ? [
            ...state,
            {
              id: `optimistic-${action.row.id}`,
              family_id: '',
              child_id: child.id,
              schedule_id: action.row.id,
              vaccine: action.row.vaccine,
              dose_label: action.row.dose_label,
              applied_at: todayIso(),
              lot: null,
              place: null,
              notes: null,
              created_at: new Date().toISOString(),
            } satisfies Vaccination,
          ]
        : state.filter((v) => v.schedule_id !== action.row.id),
  );

  const applied = new Map(optimisticVaccinations.filter((v) => v.schedule_id).map((v) => [v.schedule_id!, v]));
  const months = ageInMonths(child.birth_date);

  const byAge = schedule.reduce<Map<number, VaccineScheduleRow[]>>((acc, row) => {
    const list = acc.get(row.age_months) ?? [];
    list.push(row);
    acc.set(row.age_months, list);
    return acc;
  }, new Map());

  return (
    <div className="space-y-5">
      <p className="rounded-xl bg-muted px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        Este calendario es referencial y sigue el esquema oficial del país de tu cuenta.
        Confirma siempre las fechas y las dosis con tu pediatra o el centro de salud.
      </p>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {[...byAge.entries()].map(([age, rows]) => {
        const due = age <= months;
        return (
          <section key={age} className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              {age === 0 ? 'Al nacer' : `${age} ${age === 1 ? 'mes' : 'meses'}`}
              {due && rows.some((r) => !applied.has(r.id)) && (
                <span className="rounded-full bg-destructive/12 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                  pendiente
                </span>
              )}
            </h3>
            <ul className="overflow-hidden rounded-2xl border border-border bg-card">
              {rows.map((row, i) => {
                const record = applied.get(row.id);
                return (
                  <li key={row.id} className={cn(i > 0 && 'border-t border-border')}>
                    <button
                      role="checkbox"
                      aria-checked={!!record}
                      aria-label={`${row.vaccine} ${row.dose_label ?? ''}`}
                      disabled={pending}
                      onClick={() =>
                        startTransition(async () => {
                          applyOptimistic({ row, applied: !record });
                          const result = record
                            ? await undoVaccination(child.id, row.id)
                            : await recordVaccination(child.id, {
                                scheduleId: row.id,
                                vaccine: row.vaccine,
                                doseLabel: row.dose_label,
                                appliedAt: todayIso(),
                              });
                          if (result.ok) setError('');
                          else setError(result.error);
                        })
                      }
                      className="flex w-full items-start gap-3 p-3.5 text-left transition-colors hover:bg-muted/40"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors',
                          record ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                        )}
                      >
                        {record && <Check className="size-4" strokeWidth={3} />}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className={cn('block text-sm font-medium', record && 'text-muted-foreground')}>
                          {row.vaccine}
                          {row.dose_label && <span className="font-normal text-muted-foreground"> · {row.dose_label}</span>}
                        </span>
                        {row.protects && <span className="mt-0.5 block text-xs text-muted-foreground">Protege contra {row.protects.toLowerCase()}</span>}
                        {record?.applied_at && (
                          <span className="mt-1 block text-xs text-primary">Aplicada el {formatDateShort(record.applied_at)}</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// ─── Hitos del desarrollo ───────────────────────────────────────────────────

function MilestonesPanel({
  child, catalog, milestones,
}: {
  child: Child;
  catalog: MilestoneCatalogItem[];
  milestones: Milestone[];
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  const [optimisticMilestones, applyOptimistic] = useOptimistic(
    milestones,
    (state: Milestone[], action: { item: MilestoneCatalogItem; achieved: boolean }) =>
      action.achieved
        ? [
            ...state,
            {
              id: `optimistic-${action.item.id}`,
              family_id: '',
              child_id: child.id,
              catalog_id: action.item.id,
              name: action.item.name,
              achieved_at: todayIso(),
              note: null,
              photo_id: null,
              created_at: new Date().toISOString(),
            } satisfies Milestone,
          ]
        : state.filter((m) => m.catalog_id !== action.item.id),
  );

  const achieved = new Map(optimisticMilestones.filter((m) => m.catalog_id).map((m) => [m.catalog_id!, m]));

  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-muted px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        Cada bebé lleva su propio ritmo y los rangos son amplios. Esto es para
        celebrar y recordar, no para comparar. Si algo te preocupa, coméntalo en el próximo control.
      </p>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <ul className="space-y-2">
        {catalog.map((item) => {
          const record = achieved.get(item.id);
          return (
            <li key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card">
              <button
                role="checkbox"
                aria-checked={!!record}
                aria-label={item.name}
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    applyOptimistic({ item, achieved: !record });
                    const result = record
                      ? await undoMilestone(child.id, item.id)
                      : await recordMilestone(child.id, { catalogId: item.id, name: item.name, achievedAt: todayIso() });
                    if (result.ok) setError('');
                    else setError(result.error);
                  })
                }
                className="flex w-full items-start gap-3 p-3.5 text-left transition-colors hover:bg-muted/40"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors',
                    record ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                  )}
                >
                  {record && <Check className="size-4" strokeWidth={3} />}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">
                    <span aria-hidden="true" className="mr-1.5">{item.emoji}</span>
                    {item.name}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Suele pasar entre los {item.range_label}
                  </span>
                  {record && (
                    <span className="mt-1 block text-xs text-primary">
                      Lo logró el {formatDateShort(record.achieved_at)} ·{' '}
                      {describeAge(child.birth_date, new Date(`${record.achieved_at}T12:00:00`))}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ─── Piezas compartidas ─────────────────────────────────────────────────────

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function Row({ term, desc }: { term: string; desc: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{term}</dt>
      <dd className="whitespace-pre-wrap text-sm leading-relaxed">{desc}</dd>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm leading-relaxed text-muted-foreground">
      {text}
    </p>
  );
}

function DeleteButton({ onDelete, label }: { onDelete: () => Promise<ActionResult>; label: string }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const router = useRouter();
  const toast = useToast();

  if (confirming) {
    return (
      <span className="flex shrink-0 items-center gap-1">
        <button
          onClick={() =>
            startTransition(async () => {
              const result = await onDelete();
              if (result.ok) { toast('Eliminado'); router.refresh(); }
              else toast(result.error, 'destructive');
            })
          }
          disabled={pending}
          className="rounded-lg bg-destructive px-2 py-1 text-xs font-medium text-white"
        >
          {pending ? '…' : 'Eliminar'}
        </button>
        <button onClick={() => setConfirming(false)} className="rounded-lg px-2 py-1 text-xs text-muted-foreground">
          No
        </button>
      </span>
    );
  }

  return (
    <button
      onClick={() => setConfirming(true)}
      aria-label={label}
      className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
    >
      <Trash2 className="size-4" />
    </button>
  );
}
