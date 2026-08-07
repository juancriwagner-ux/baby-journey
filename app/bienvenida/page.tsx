import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { ChildForm } from '@/components/app/child-form';
import { getFamilyContext } from '@/lib/data/family';
import { Logo } from '@/components/brand/logo';

export const metadata: Metadata = {
  title: 'Bienvenido · Primerizos',
  robots: { index: false },
};

export default async function BienvenidaPage() {
  const ctx = await getFamilyContext();
  if (!ctx) redirect('/entrar');

  // Si ya tiene un hijo cargado, el onboarding está hecho.
  if (ctx.children.length > 0) redirect('/inicio');

  return (
    <main className="mx-auto max-w-md space-y-8 px-6 py-12">
      <div className="space-y-3 text-center">
        <Logo className="mx-auto size-12" />
        <h1 className="text-2xl font-semibold tracking-tight">Cuéntanos de tu peque</h1>
        <p className="text-sm text-muted-foreground">
          Con esto armamos su lista de esenciales, su calendario de vacunas y su álbum.
          Puedes cambiarlo cuando quieras.
        </p>
      </div>

      <ChildForm submitLabel="Empezar" redirectTo="/inicio" />
    </main>
  );
}
