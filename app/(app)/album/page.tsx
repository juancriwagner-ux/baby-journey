import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { AlbumGrid } from '@/components/app/album-grid';
import { ChildSwitcher } from '@/components/app/child-switcher';
import { getActiveChild, getFamilyContext } from '@/lib/data/family';
import { createClient } from '@/lib/supabase/server';
import { albumSlots, withSignedUrls } from '@/lib/data/photos';
import type { Photo } from '@/lib/types/database';

export const metadata: Metadata = {
  title: 'Álbum · Primerizos',
  robots: { index: false },
};

export default async function AlbumPage({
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

  const { data } = await supabase
    .from('photos')
    .select('*')
    .eq('child_id', child.id)
    .order('month', { ascending: true });

  const photos = await withSignedUrls((data as Photo[] | null) ?? []);

  return (
    <div className="space-y-5">
      <ChildSwitcher childrenList={ctx.children} activeId={child.id} basePath="/album" />

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">El álbum de {child.name}</h1>
        <p className="text-sm text-muted-foreground">
          Una foto al mes. Al año tienes un álbum listo para imprimir.
        </p>
      </header>

      <AlbumGrid
        slots={albumSlots(photos)}
        familyId={ctx.family.id}
        childId={child.id}
        childName={child.name}
        isPremium={ctx.isPremium}
      />
    </div>
  );
}
