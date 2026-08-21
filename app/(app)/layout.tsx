import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BottomNav, SideNav } from '@/components/app/bottom-nav';
import { LogoWordmark } from '@/components/brand/logo';
import { ToastProvider } from '@/components/ui/toast';
import { getFamilyContext } from '@/lib/data/family';
import { Sparkles } from 'lucide-react';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getFamilyContext();

  // El middleware ya bloqueó a los no autenticados. Si llegamos aquí sin
  // contexto, es que el usuario existe pero no tiene familia — pasa solo si el
  // trigger de alta falló. Mandarlo al onboarding la crea.
  if (!ctx) redirect('/bienvenida');

  return (
    <ToastProvider>
      <div className="min-h-dvh">
        <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-lg">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
            <Link href="/inicio" aria-label="Ir al inicio">
              <LogoWordmark />
            </Link>

            {!ctx.isPremium && (
              <Link
                href="/premium"
                className="flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
              >
                <Sparkles className="size-3.5" />
                Hazte Premium
              </Link>
            )}
          </div>
        </header>

        <div className="mx-auto flex max-w-5xl gap-8 px-4 pt-6 pb-24 md:pb-10">
          <SideNav />
          <main className="min-w-0 flex-1">{children}</main>
        </div>

        <BottomNav />
      </div>
    </ToastProvider>
  );
}
