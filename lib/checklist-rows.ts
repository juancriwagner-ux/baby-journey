import type { EssentialCatalogItem, Phase, Priority } from '@/lib/types/database';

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
