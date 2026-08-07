import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { ChildForm } from '@/components/app/child-form';
import { getFamilyContext } from '@/lib/data/family';

export const metadata: Metadata = {
  title: 'Agregar un hijo · Primerizos',
  robots: { index: false },
};

export default async function NuevoHijoPage() {
  const ctx = await getFamilyContext();
  if (!ctx) redirect('/entrar');

  return (
    <div className="mx-auto max-w-md space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Agregar un hijo</h1>
        <p className="text-sm text-muted-foreground">
          Cada peque tiene su propia lista, su historial y su álbum.
        </p>
      </header>
      <ChildForm submitLabel="Agregar" redirectTo="/ajustes" />
    </div>
  );
}
