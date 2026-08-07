import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Las rutas de la app privada no tienen nada que indexar y solo gastan
      // presupuesto de rastreo.
      disallow: ['/inicio', '/lista', '/salud', '/fotos', '/album', '/ajustes', '/admin', '/premium', '/api/', '/auth/'],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
