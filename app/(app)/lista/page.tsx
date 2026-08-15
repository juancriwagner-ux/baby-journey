import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { Checklist } from '@/components/app/checklist';
import { AiChecklistButton } from '@/components/app/ai-checklist-button';
import { buildRows } from '@/lib/checklist-rows';
import { getFamilyContext } from '@/lib/data/family';
import { createClient } from '@/lib/supabase/server';
import type { ChecklistItem, EssentialCatalogItem } from '@/lib/types/database';

export const metadata: Metadata = {
  title: 'Lista de esenciales · Primerizos',
  robots: { index: false },
};

export default async function ListaPage() {
  const ctx = await getFamilyContext();
  if (!ctx) redirect('/entrar');

  const supabase = await createClient();

  const [catalogRes, savedRes] = await Promise.all([
    // country_code NULL = universal; las filas del país del usuario se suman.
    supabase
      .from('essentials_catalog')
      .select('*')
      .or(`country_code.is.null,country_code.eq.${ctx.family.country_code}`)
      .order('category')
      .order('sort_order'),
    supabase.from('checklist_items').select('*').eq('family_id', ctx.family.id),
  ]);

  const rows = buildRows(
    (catalogRes.data as EssentialCatalogItem[] | null) ?? [],
    (savedRes.data as ChecklistItem[] | null) ?? [],
  );

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Lista de esenciales</h1>
        <p className="text-sm text-muted-foreground">
          Todo lo que de verdad necesitas. Marca lo que ya tienes.
        </p>
      </header>

      <AiChecklistButton isPremium={ctx.isPremium} />

      <Checklist items={rows} />
    </div>
  );
}
