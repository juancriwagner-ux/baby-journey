import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { CheckCircle2, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getFamilyContext } from '@/lib/data/family';

export const metadata: Metadata = {
  title: 'Gracias · Primerizos',
  robots: { index: false },
};

export default async function GraciasPage() {
  const ctx = await getFamilyContext();
  if (!ctx) redirect('/entrar');

  // El webhook puede tardar unos segundos en confirmar el cobro. Mostramos el
  // estado real en vez de asumir que ya está activo.
  const confirmed = ctx.isPremium;

  return (
    <div className="mx-auto max-w-md space-y-6 py-8 text-center">
      {confirmed ? (
        <CheckCircle2 className="mx-auto size-14 text-primary" />
      ) : (
        <Clock className="mx-auto size-14 text-muted-foreground" />
      )}

      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          {confirmed ? '¡Ya eres Premium!' : 'Estamos confirmando tu pago'}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {confirmed
            ? 'Ya puedes descargar el álbum en alta resolución, sin marca de agua, y agregar todos los hijos que quieras.'
            : 'Mercado Pago nos avisa en cuanto se procese. Suele tardar menos de un minuto — puedes seguir usando la app y volver a revisar.'}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <Button asChild className="h-12 rounded-xl">
          <Link href="/album">Ir a mi álbum</Link>
        </Button>
        {!confirmed && (
          <Button asChild variant="outline" className="h-12 rounded-xl">
            <Link href="/premium/gracias">Volver a revisar</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
