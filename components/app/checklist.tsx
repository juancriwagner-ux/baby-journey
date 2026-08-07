'use client';

import { useMemo, useOptimistic, useState, useTransition } from 'react';
import { Check, Plus, Search, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { addCustomItem, removeCustomItem, toggleChecklistItem } from '@/lib/actions/checklist';
import type { EssentialCatalogItem, Phase, Priority } from '@/lib/types/database';
import { cn } from '@/lib/utils';

const CATEGORY_EMOJI: Record<string, string> = {
  'Alimentación': '🍼',
  'Pañales y cambio': '🧷',
  'Ropa': '👕',
  'Sueño': '😴',
  'Baño y cuidado': '🛁',
  'Salud y seguridad': '🏥',
  'Juego y desarrollo': '🎲',
  'Para la mamá': '💐',
  'Mis cosas': '📝',
};

const PRIORITY_STYLE: Record<Priority, string> = {
  esencial: 'bg-primary/12 text-primary',
  recomendado: 'bg-muted text-muted-foreground',
  opcional: 'bg-transparent text-muted-foreground/70',
};

const PHASE_LABEL: Record<Phase, string> = {
  antes_de_nacer: 'Antes de nacer',
  primeros_meses: 'Primeros meses',
  mas_adelante: 'Más adelante',
};

export interface ChecklistRow {
  key: string;
  name: string;
  category: string;
  priority: Priority;
  phase: Phase;
  tip: string | null;
  checked: boolean;
  customId: string | null;
}

export function Checklist({ items }: { items: ChecklistRow[] }) {
  const [query, setQuery] = useState('');
  const [phase, setPhase] = useState<Phase | 'todas'>('todas');
  const [hideChecked, setHideChecked] = useState(false);
  const [, startTransition] = useTransition();

  // useOptimistic hace que el check responda al instante. Sin esto se siente
  // roto: marcar 50 ítems con un round-trip cada uno es insoportable.
  const [optimistic, setOptimistic] = useOptimistic(
    items,
    (state: ChecklistRow[], update: { key: string; checked: boolean }) =>
      state.map((i) => (i.key === update.key ? { ...i, checked: update.checked } : i)),
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return optimistic.filter((i) => {
      if (phase !== 'todas' && i.phase !== phase) return false;
      if (hideChecked && i.checked) return false;
      if (q && !i.name.toLowerCase().includes(q) && !i.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [optimistic, query, phase, hideChecked]);

  const grouped = useMemo(() => {
    const map = new Map<string, ChecklistRow[]>();
    for (const item of visible) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return [...map.entries()];
  }, [visible]);

  const total = optimistic.length;
  const done = optimistic.filter((i) => i.checked).length;
  const progress = total === 0 ? 0 : Math.round((done / total) * 100);

  function toggle(item: ChecklistRow) {
    const next = !item.checked;
    startTransition(async () => {
      setOptimistic({ key: item.key, checked: next });
      await toggleChecklistItem(item.name, item.category, next);
    });
  }

  return (
    <div className="space-y-5">
      {/* ─── Progreso ───────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-medium">
            <span className="tabular text-2xl font-semibold">{done}</span>
            <span className="text-muted-foreground"> de {total} listos</span>
          </p>
          <p className="tabular text-sm font-semibold text-primary">{progress}%</p>
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progreso de la lista"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* ─── Filtros ────────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar en la lista…"
            aria-label="Buscar en la lista"
            className="h-11 rounded-xl pl-10"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(['todas', 'antes_de_nacer', 'primeros_meses', 'mas_adelante'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPhase(p)}
              aria-pressed={phase === p}
              className={cn(
                'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                phase === p
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground hover:border-foreground/25',
              )}
            >
              {p === 'todas' ? 'Todas' : PHASE_LABEL[p]}
            </button>
          ))}
          <button
            onClick={() => setHideChecked((v) => !v)}
            aria-pressed={hideChecked}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
              hideChecked
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:border-foreground/25',
            )}
          >
            Ocultar listos
          </button>
        </div>
      </div>

      {/* ─── Lista ──────────────────────────────────────────────────────── */}
      {grouped.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {query ? `Nada coincide con “${query}”.` : 'Nada por aquí con esos filtros.'}
        </p>
      ) : (
        <div className="space-y-6">
          {grouped.map(([category, rows]) => (
            <section key={category} className="space-y-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <span aria-hidden="true">{CATEGORY_EMOJI[category] ?? '📦'}</span>
                {category}
                <span className="tabular text-xs font-normal text-muted-foreground">
                  {rows.filter((r) => r.checked).length}/{rows.length}
                </span>
              </h2>

              <ul className="overflow-hidden rounded-2xl border border-border bg-card">
                {rows.map((item, i) => (
                  <li key={item.key} className={cn(i > 0 && 'border-t border-border')}>
                    <div className="flex items-start gap-3 p-3.5">
                      <button
                        onClick={() => toggle(item)}
                        role="checkbox"
                        aria-checked={item.checked}
                        aria-label={item.name}
                        className={cn(
                          'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors',
                          item.checked
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border hover:border-primary/50',
                        )}
                      >
                        {item.checked && <Check className="size-4" strokeWidth={3} />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className={cn('text-sm', item.checked && 'text-muted-foreground line-through')}>
                            {item.name}
                          </span>
                          {item.priority === 'esencial' && (
                            <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-semibold', PRIORITY_STYLE.esencial)}>
                              esencial
                            </span>
                          )}
                        </div>
                        {item.tip && !item.checked && (
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.tip}</p>
                        )}
                      </div>

                      {item.customId && <DeleteCustom id={item.customId} />}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <AddCustomItem categories={[...new Set(items.map((i) => i.category))]} />
    </div>
  );
}

function DeleteCustom({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      onClick={() => startTransition(() => void removeCustomItem(id))}
      disabled={pending}
      aria-label="Eliminar este ítem"
      className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
    >
      <Trash2 className="size-4" />
    </button>
  );
}

function AddCustomItem({ categories }: { categories: string[] }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  if (!open) {
    return (
      <Button variant="outline" onClick={() => setOpen(true)} className="h-12 w-full gap-2 rounded-xl">
        <Plus className="size-4" />
        Agregar algo mío
      </Button>
    );
  }

  return (
    <form
      action={(formData) =>
        startTransition(async () => {
          const result = await addCustomItem(formData);
          if (result.ok) {
            setOpen(false);
            setError('');
          } else {
            setError(result.error);
          }
        })
      }
      className="space-y-3 rounded-2xl border border-border bg-card p-4"
    >
      <Input name="name" placeholder="¿Qué necesitas?" required maxLength={200} autoFocus className="h-11 rounded-xl" />
      <select
        name="category"
        defaultValue={categories[0] ?? 'Mis cosas'}
        aria-label="Categoría"
        className="h-11 w-full rounded-xl border border-input bg-transparent px-3 text-sm"
      >
        {[...categories, 'Mis cosas'].map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="h-11 flex-1 rounded-xl">Agregar</Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)} className="h-11 rounded-xl">
          Cancelar
        </Button>
      </div>
    </form>
  );
}

/** Une el catálogo con lo que la familia ya marcó. */
export function buildRows(
  catalog: EssentialCatalogItem[],
  saved: Array<{ id: string; item_name: string; category: string | null; is_checked: boolean; is_custom: boolean }>,
): ChecklistRow[] {
  const savedByName = new Map(saved.map((s) => [s.item_name, s]));

  const fromCatalog: ChecklistRow[] = catalog.map((c) => ({
    key: `cat:${c.id}`,
    name: c.name,
    category: c.category,
    priority: c.priority,
    phase: c.phase,
    tip: c.tip,
    checked: savedByName.get(c.name)?.is_checked ?? false,
    customId: null,
  }));

  const catalogNames = new Set(catalog.map((c) => c.name));
  const custom: ChecklistRow[] = saved
    .filter((s) => s.is_custom && !catalogNames.has(s.item_name))
    .map((s) => ({
      key: `own:${s.id}`,
      name: s.item_name,
      category: s.category ?? 'Mis cosas',
      priority: 'recomendado' as Priority,
      phase: 'antes_de_nacer' as Phase,
      tip: null,
      checked: s.is_checked,
      customId: s.id,
    }));

  return [...fromCatalog, ...custom];
}
