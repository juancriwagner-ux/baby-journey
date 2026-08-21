import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { SignInForm } from '@/components/auth/sign-in-form';
import { Logo } from '@/components/brand/logo';

export const metadata: Metadata = {
  title: 'Entrar · Primerizos',
  description: 'Entra a Primerizos y sigue el primer año de tu bebé: lista de esenciales, controles médicos y álbum de fotos.',
  robots: { index: false },
};

export default function EntrarPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-6 py-12">
      <Link href="/" className="flex flex-col items-center gap-3">
        <Logo className="size-14" />
        <span className="font-serif text-2xl font-medium tracking-tight">Primerizos</span>
      </Link>

      <div className="text-center">
        <h1 className="text-xl font-medium">Todo sobre tu bebé, en un solo lugar</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Gratis. Sin tarjeta. Listo en menos de un minuto.
        </p>
      </div>

      <Suspense fallback={<div className="h-12 w-full max-w-sm animate-pulse rounded-xl bg-muted" />}>
        <SignInForm />
      </Suspense>
    </main>
  );
}
