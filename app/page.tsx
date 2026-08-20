import Link from 'next/link';
import type { Metadata } from 'next';
import { Button } from '@/components/ui/button';
import { LogoWordmark } from '@/components/brand/logo';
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
    title: 'La lista que de verdad necesitas',
    body: 'Más de 60 esenciales en 8 categorías, con cuántos comprar y cuáles puedes saltarte. Incluye la categoría que todas las listas olvidan: lo que necesita la mamá.',
  },
  {
    title: 'Su historial médico, ordenado',
    body: 'Visitas al pediatra, peso y talla con percentiles según los patrones de la OMS, calendario de vacunas de tu país y los hitos del desarrollo.',
  },
  {
    title: 'Una foto al mes, sin olvidarte',
    body: 'Te recordamos la foto de cada mes. Trece fotos, del recién nacido al primer cumpleaños.',
  },
  {
    title: 'El álbum se arma solo',
    body: 'Al final del año descargas un PDF listo para llevar a la imprenta, y una imagen cuadrada para compartir.',
  },
  {
    title: 'Tú y tu pareja, la misma cuenta',
    body: 'Los dos ven y anotan lo mismo. Nadie tiene que preguntar “¿anotaste el peso?”.',
  },
  {
    title: 'Tu lista, no una genérica',
    body: 'Cuéntanos tu presupuesto, tu espacio y en qué estación nace, y armamos la lista para tu caso concreto.',
  },
];

const STEPS = [
  ['Cuéntanos de tu peque', 'Su nombre y cuándo nace o nació. Nada más.'],
  ['Marca lo que ya tienes', 'La lista se adapta a tu presupuesto, tu espacio y la estación del año.'],
  ['Anota lo que pasa', 'Cada control, cada peso, cada vacuna, cada primera vez.'],
  ['Sube una foto al mes', 'Al año descargas el álbum listo para imprimir.'],
];

export default function LandingPage() {
  return (
    <>
      <header className="sticky top-0 z-30 border-b-2 border-foreground bg-background/95 backdrop-blur-lg">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5">
          <Link href="/inicio" aria-label="Ir al inicio">
            <LogoWordmark />
          </Link>
          <Button asChild variant="outline" size="sm" className="rounded-none border-foreground">
            <Link href="/entrar">Entrar</Link>
          </Button>
        </div>
      </header>

      <main>
        {/* ─── Portada ───────────────────────────────────────────────────── */}
        <section className="border-b-2 border-foreground px-5 py-14 sm:py-20">
          <div className="mx-auto max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Para papás y mamás primerizos
            </p>
            <h1 className="mt-3 text-balance font-serif text-4xl font-medium leading-[1.08] tracking-tight sm:text-6xl">
              Todo lo que necesitas para tu <em className="italic text-primary">primer</em> bebé
            </h1>
            <p className="mt-4 max-w-md text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              La lista de esenciales, sus controles médicos y el álbum del primer año.
              En un solo lugar, y gratis.
            </p>

            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
              <Button asChild size="lg" className="h-12 w-full rounded-none px-8 text-base tracking-wide sm:w-auto">
                <Link href="/entrar">Empezar gratis</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 w-full rounded-none border-foreground px-8 text-base sm:w-auto">
                <Link href="/lista-esenciales-bebe">Ver la lista de esenciales</Link>
              </Button>
            </div>

            <p className="mt-4 text-xs text-muted-foreground">
              Sin tarjeta — entras con Google en un clic.
            </p>
          </div>
        </section>

        {/* ─── Qué hace ──────────────────────────────────────────────────── */}
        <section className="px-5 py-14 sm:py-20">
          <div className="mx-auto max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Lo que resuelve
            </p>
            <div className="mt-4">
              {FEATURES.map(({ title, body }, i) => (
                <article
                  key={title}
                  className="grid grid-cols-[2.5rem_1fr] items-start gap-4 border-t border-border py-4 first:border-t-0 sm:grid-cols-[3rem_1fr]"
                >
                  <span className="tabular pt-0.5 text-xs font-bold tracking-wide text-primary">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ─── Cómo funciona ─────────────────────────────────────────────── */}
        <section className="border-t-2 border-foreground px-5 py-14 sm:py-20">
          <div className="mx-auto max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Cómo funciona
            </p>
            <div className="mt-4">
              {STEPS.map(([title, body], i) => (
                <div
                  key={title}
                  className="grid grid-cols-[2.5rem_1fr] items-start gap-4 border-t border-border py-4 first:border-t-0 sm:grid-cols-[3rem_1fr]"
                >
                  <span className="tabular pt-0.5 text-xs font-bold tracking-wide text-primary">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── Cierre ────────────────────────────────────────────────────── */}
        <section className="border-t-2 border-foreground px-5 py-14 text-center sm:py-20">
          <div className="mx-auto max-w-xl">
            <h2 className="text-balance font-serif text-2xl font-medium tracking-tight sm:text-3xl">
              El primer año pasa <em className="italic text-primary">muy rápido</em>
            </h2>
            <p className="mt-3 text-pretty leading-relaxed text-muted-foreground">
              Empieza hoy y no tendrás que acordarte de nada.
            </p>
            <Button asChild size="lg" className="mt-7 h-12 rounded-none px-8 text-base tracking-wide">
              <Link href="/entrar">Crear mi cuenta gratis</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-foreground">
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
