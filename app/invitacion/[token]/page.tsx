import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/brand/logo';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Invitación · Primerizos',
  robots: { index: false },
};

export default async function InvitacionPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();

  // Sin sesión: al login, arrastrando el token para aceptarlo en el callback.
  if (!user) {
    redirect(`/entrar?invite=${encodeURIComponent(token)}`);
  }

  // Con sesión: se acepta aquí mismo vía RPC, que valida vigencia y unicidad.
  const { error } = await supabase.rpc('accept_family_invite', { p_token: token });

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo className="size-14" />
      {error ? (
        <>
          <h1 className="text-xl font-semibold tracking-tight">Esta invitación ya no sirve</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Puede que haya vencido o que ya la hayas usado. Pídele a tu pareja que te
            genere una nueva desde sus ajustes.
          </p>
          <Button asChild variant="outline" className="h-12 w-full rounded-xl">
            <Link href="/inicio">Ir a mi cuenta</Link>
          </Button>
        </>
      ) : (
        <>
          <h1 className="text-xl font-semibold tracking-tight">¡Ya estás dentro!</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Ahora ves y anotas lo mismo que tu pareja: la lista, los controles médicos
            y las fotos del álbum.
          </p>
          <Button asChild className="h-12 w-full rounded-xl">
            <Link href="/inicio">Empezar</Link>
          </Button>
        </>
      )}
    </main>
  );
}
