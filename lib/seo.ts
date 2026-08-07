export const SITE = {
  name: 'Primerizos',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://primerizos.app',
  description:
    'Lista de esenciales para el bebé, controles médicos con percentiles de la OMS y el álbum del primer año. Para papás y mamás primerizos.',
  locale: 'es',
} as const;

/**
 * JSON-LD de la aplicación.
 *
 * Es lo que permite a Google mostrar el resultado enriquecido con el precio y
 * la valoración, que es la diferencia entre un enlace azul y un resultado que
 * ocupa el doble de alto en la página.
 */
export function appJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: SITE.name,
    url: SITE.url,
    description: SITE.description,
    applicationCategory: 'HealthApplication',
    operatingSystem: 'Web, iOS, Android',
    inLanguage: 'es',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'CLP',
      description: 'Plan gratuito con lista de esenciales, historial médico y álbum de fotos.',
    },
  };
}

/** Marca la lista de esenciales como un artículo con pasos, para el snippet. */
export function checklistJsonLd(categories: Array<{ name: string; items: string[] }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'Lista de esenciales para un bebé recién nacido',
    description:
      'Todo lo que necesitas comprar antes de que nazca tu bebé, organizado por categoría y con cantidades concretas.',
    inLanguage: 'es',
    step: categories.map((c, i) => ({
      '@type': 'HowToSection',
      position: i + 1,
      name: c.name,
      itemListElement: c.items.map((item, j) => ({
        '@type': 'HowToStep',
        position: j + 1,
        name: item,
      })),
    })),
  };
}

export function faqJsonLd(faqs: Array<{ q: string; a: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}
