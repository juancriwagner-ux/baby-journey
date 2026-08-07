import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Primerizos',
    short_name: 'Primerizos',
    description: 'Lista de esenciales, controles médicos y el álbum del primer año de tu bebé.',
    start_url: '/inicio',
    display: 'standalone',
    background_color: '#fdfbf7',
    theme_color: '#d2634e',
    lang: 'es',
    orientation: 'portrait',
    categories: ['health', 'lifestyle', 'parenting'],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
