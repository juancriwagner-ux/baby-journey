import Link from 'next/link';
import type { Metadata } from 'next';
import { BookImage, Camera, HeartPulse, ListChecks, Sparkles, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Logo, LogoWordmark } from '@/components/brand/logo';
import { SITE } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Primerizos · Todo lo que necesitas para tu primer bebé',
  description:
    'Lista de esenciales para el bebé, control de visitas al pediatra con percentiles de la OMS, calendario de vacunas y un álbum de fotos mes a mes listo para imprimir. Gratis.',
  alternates: { canonical: SITE.url },
  openGraph: {
    title: 'Primerizos · Todo lo que necesitas para tu primer bebé',
    description:
      'Lista de esenciales, controles médicos y el álbum del primer año. Hecho para papás y mamás primerizos.',
    url: SITE.url,
    siteName: SITE.name,
    locale: 'es',
    type: 'website',
  },
};

const FEATURES = [
  {
    Icon: ListChecks,
    title: 'La lista que de verdad necesitas',
    body: 'Más de 60 esenciales en 8 categorías, con cuántos comprar y cuáles puedes saltarte. Incluye la categoría que todas las listas olvidan: lo que necesita la mamá.',
  },
  {
    Icon: HeartPulse,
    title: 'Su historial médico, ordenado',
    body: 'Visitas al pediatra, peso y talla con percentiles según los patrones de la OMS, calendario de vacunas de tu país y los hitos del desarrollo.',
  },
  {
    Icon: Camera,
    title: 'Una foto al mes, sin olvidarte',
    body: 'Te recordamos la foto de cada mes. Trece fotos, del recién nacido al primer cumpleaños.',
  },
  {
    Icon: BookImage,
    title: 'El álbum se arma solo',
    body: 'Al final del año descargas un PDF listo para llevar a la imprenta, y una imagen cuadrada para compartir.',
  },
  {
    Icon: Users,
    title: 'Tú y tu pareja, la misma cuenta',
    body: 'Los dos ven y anotan lo mismo. Nadie tiene que preguntar “¿anotaste el peso?”.',
  },
  {
    Icon: Sparkles,
    title: 'Tu lista, no una genérica',
    body: 'Cuéntanos tu presupuesto, tu espacio y en qué estación nace, y armamos la lista para tu caso concreto.',
  },
];

export default function LandingPage() {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-lg">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5">
          <LogoWordmark />
          <Button asChild size="sm" className="rounded-full">
            <Link href="/entrar">Entrar</Link>
          </Button>
        </div>
      </header>

      <main>
        {/* ─── Portada ───────────────────────────────────────────────────── */}
        <section className="mx-auto max-w-3xl px-5 py-16 text-center sm:py-24">
          <Logo className="mx-auto size-14" />
          <h1 className="mt-6 text-balance font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Todo lo que necesitas para tu primer bebé
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
            La lista de esenciales, sus controles médicos y el álbum del primer año.
            En un solo lugar, y gratis.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Button asChild size="lg" className="h-12 w-full rounded-xl px-8 text-base sm:w-auto">
              <Link href="/entrar">Empezar gratis</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 w-full rounded-xl px-8 text-base sm:w-auto">
              <Link href="/lista-esenciales-bebe">Ver la lista de esenciales</Link>
            </Button>
          </div>

          <p className="mt-4 text-xs text-muted-foreground">
            Sin tarjeta. Entras con Google en un clic.
          </p>
        </section>

        {/* ─── Qué hace ──────────────────────────────────────────────────── */}
        <section className="border-t border-border bg-card/40">
          <div className="mx-auto max-w-5xl px-5 py-16 sm:py-20">
            <h2 className="text-balance text-center font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
              Lo que resuelve
            </h2>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ Icon, title, body }) => (
                <article key={title} className="rounded-2xl border border-border bg-background p-5">
                  <Icon className="size-5 text-primary" />
                  <h3 className="mt-3 text-sm font-semibold">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ─── Cómo funciona ─────────────────────────────────────────────── */}
        <section className="mx-auto max-w-3xl px-5 py-16 sm:py-20">
          <h2 className="text-balance text-center font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
            Cómo funciona
          </h2>
          <ol className="mt-10 space-y-6">
            {[
              ['Cuéntanos de tu peque', 'Su nombre y cuándo nace o nació. Nada más.'],
              ['Marca lo que ya tienes', 'La lista se adapta a tu presupuesto, tu espacio y la estación del año.'],
              ['Anota lo que pasa', 'Cada control, cada peso, cada vacuna, cada primera vez.'],
              ['Sube una foto al mes', 'Al año descargas el álbum listo para imprimir.'],
            ].map(([title, body], i) => (
              <li key={title} className="flex gap-4">
                <span className="tabular flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/12 text-sm font-semibold text-primary">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* ─── Cierre ────────────────────────────────────────────────────── */}
        <section className="border-t border-border bg-gradient-to-b from-primary/8 to-transparent">
          <div className="mx-auto max-w-2xl px-5 py-16 text-center sm:py-20">
            <h2 className="text-balance font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
              El primer año pasa muy rápido
            </h2>
            <p className="mt-3 text-pretty leading-relaxed text-muted-foreground">
              Empieza hoy y no tendrás que acordarte de nada.
            </p>
            <Button asChild size="lg" className="mt-7 h-12 rounded-xl px-8 text-base">
              <Link href="/entrar">Crear mi cuenta gratis</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <LogoWordmark className="text-foreground" />
          <nav className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/lista-esenciales-bebe" className="hover:text-foreground">Lista de esenciales</Link>
            <Link href="/blog" className="hover:text-foreground">Blog</Link>
            <Link href="/privacidad" className="hover:text-foreground">Privacidad</Link>
            <Link href="/terminos" className="hover:text-foreground">Términos</Link>
          </nav>
        </div>
        <p className="mx-auto max-w-5xl px-5 pb-8 text-xs leading-relaxed text-muted-foreground">
          Primerizos no da consejo médico. La información de la app es referencial y no
          reemplaza el criterio de tu pediatra.
        </p>
      </footer>
    </>
  );
}
