import Link from 'next/link';
import type { Metadata } from 'next';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LogoWordmark } from '@/components/brand/logo';
import { createClient } from '@/lib/supabase/server';
import { SITE, checklistJsonLd, faqJsonLd } from '@/lib/seo';
import type { EssentialCatalogItem } from '@/lib/types/database';

// La lista cambia poco: se regenera una vez al día y se sirve estática, que es
// lo que hace que aguante tráfico de búsqueda sin tocar la base de datos.
export const revalidate = 86400;

const TITLE = 'Lista de esenciales para el bebé: qué comprar antes de que nazca';
const DESCRIPTION =
  'La lista completa de lo que necesita un recién nacido, por categoría y con cantidades concretas. Incluye lo que puedes saltarte y lo que necesita la mamá. Gratis y descargable.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE.url}/lista-esenciales-bebe` },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/lista-esenciales-bebe`,
    siteName: SITE.name,
    locale: 'es',
    type: 'article',
  },
};

const FAQS = [
  {
    q: '¿Cuándo debo empezar a comprar las cosas del bebé?',
    a: 'La mayoría empieza alrededor de la semana 28 y deja el bolso de la clínica listo en la semana 34. Comprar antes tiene un riesgo: acumular talla de recién nacido, que muchos bebés dejan atrás en dos semanas.',
  },
  {
    q: '¿Cuántos bodys necesita un recién nacido?',
    a: 'Entre 6 y 8. Los bebés se ensucian varias veces al día los primeros meses. Conviene que sean cruzados, para no tener que pasarlos por la cabeza.',
  },
  {
    q: '¿Qué cosas puedo NO comprar?',
    a: 'El extractor de leche puede esperar a que se establezca la lactancia; muchas madres no lo necesitan. El basurero de pañales, la hamaca y el móvil de cuna son opcionales. La silla alta recién sirve desde los 6 meses.',
  },
  {
    q: '¿Qué es lo único imprescindible para salir de la clínica?',
    a: 'La silla de auto, que es obligatoria por ley. Instálala y practica el mecanismo antes del parto, no en el estacionamiento con el bebé en brazos.',
  },
  {
    q: '¿Cuánto cuesta equipar a un bebé?',
    a: 'Varía mucho según el país y cuánto compres usado. Lo que más pesa son la cuna, el coche y la silla de auto. Casi todo lo demás se puede conseguir de segunda mano sin problema, salvo el colchón y la silla de auto, que conviene comprar nuevos por seguridad.',
  },
];

export default async function ListaEsencialesPage() {
  const supabase = await createClient();

  const { data } = await supabase
    .from('essentials_catalog')
    .select('*')
    .is('country_code', null)
    .order('category')
    .order('sort_order');

  const items = (data as EssentialCatalogItem[] | null) ?? [];

  const grouped = items.reduce<Map<string, EssentialCatalogItem[]>>((acc, item) => {
    const list = acc.get(item.category) ?? [];
    list.push(item);
    acc.set(item.category, list);
    return acc;
  }, new Map());

  const categories = [...grouped.entries()];
  const essentialCount = items.filter((i) => i.priority === 'esencial').length;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            checklistJsonLd(categories.map(([name, list]) => ({ name, items: list.map((i) => i.name) }))),
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQS)) }}
      />

      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-5">
          <Link href="/"><LogoWordmark /></Link>
          <Button asChild size="sm" className="rounded-full">
            <Link href="/entrar">Guardar mi lista</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10">
        <article>
          <h1 className="text-balance font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            Lista de esenciales para el bebé
          </h1>
          <p className="mt-4 text-pretty leading-relaxed text-muted-foreground">
            Esta es la lista completa de lo que necesita un recién nacido: {items.length} ítems
            en {categories.length} categorías, de los cuales {essentialCount} son realmente
            imprescindibles. Cada uno indica si es esencial, recomendado u opcional, y varios
            traen un consejo de por qué —o cuándo— conviene comprarlo.
          </p>

          <div className="mt-6 rounded-2xl border border-primary/25 bg-primary/5 p-4">
            <p className="text-sm leading-relaxed">
              <strong className="font-semibold">Marca lo que ya tienes.</strong> Crea una cuenta
              gratis y la lista se guarda, se sincroniza con tu pareja y se adapta a tu
              presupuesto, tu espacio y la estación en la que nace tu bebé.
            </p>
            <Button asChild className="mt-3 h-11 w-full rounded-xl sm:w-auto">
              <Link href="/entrar">Empezar gratis</Link>
            </Button>
          </div>

          {/* Índice: mejora el tiempo en página y le da a Google los enlaces
              de salto que aparecen bajo el resultado de búsqueda. */}
          <nav aria-label="Categorías" className="mt-8 flex flex-wrap gap-2">
            {categories.map(([category]) => (
              <a
                key={category}
                href={`#${slugify(category)}`}
                className="rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
              >
                {category}
              </a>
            ))}
          </nav>

          {categories.map(([category, list]) => (
            <section key={category} id={slugify(category)} className="mt-10 scroll-mt-20">
              <h2 className="text-xl font-semibold tracking-tight">{category}</h2>
              <ul className="mt-4 space-y-2">
                {list.map((item) => (
                  <li key={item.id} className="rounded-2xl border border-border bg-card p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Check className="size-4 shrink-0 text-muted-foreground" />
                      <span className="text-sm font-medium">{item.name}</span>
                      {item.priority === 'esencial' && (
                        <span className="rounded-full bg-primary/12 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                          esencial
                        </span>
                      )}
                      {item.phase === 'mas_adelante' && (
                        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                          puede esperar
                        </span>
                      )}
                    </div>
                    {item.tip && (
                      <p className="mt-1.5 pl-6 text-sm leading-relaxed text-muted-foreground">{item.tip}</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <section className="mt-14">
            <h2 className="text-xl font-semibold tracking-tight">Preguntas frecuentes</h2>
            <dl className="mt-4 space-y-4">
              {FAQS.map((faq) => (
                <div key={faq.q} className="rounded-2xl border border-border bg-card p-4">
                  <dt className="text-sm font-semibold">{faq.q}</dt>
                  <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{faq.a}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="mt-14 rounded-2xl bg-gradient-to-br from-primary/12 to-accent/40 p-6 text-center">
            <h2 className="text-balance text-xl font-semibold tracking-tight">
              Guarda tu lista y sigue el primer año
            </h2>
            <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
              Además de la lista, Primerizos guarda las visitas al pediatra, el peso y la
              talla con percentiles de la OMS, las vacunas y el álbum de fotos mes a mes.
            </p>
            <Button asChild className="mt-5 h-12 rounded-xl px-8">
              <Link href="/entrar">Crear mi cuenta gratis</Link>
            </Button>
          </section>

          <p className="mt-10 text-xs leading-relaxed text-muted-foreground">
            Esta lista es orientativa y no reemplaza las indicaciones de tu matrona o pediatra.
          </p>
        </article>
      </main>
    </>
  );
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
