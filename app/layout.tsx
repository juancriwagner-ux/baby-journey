import type { Metadata, Viewport } from 'next';
import { Archivo, Newsreader } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { SITE, appJsonLd } from '@/lib/seo';
import './globals.css';

const sans = Archivo({ variable: '--font-body', subsets: ['latin'], display: 'swap' });

// Una serif editorial para títulos y el álbum: tinta y papel, no la pareja
// Inter+Fraunces que repite cualquier sitio hecho con IA.
const serif = Newsreader({
  variable: '--font-display',
  subsets: ['latin'],
  style: ['normal', 'italic'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: 'Primerizos · Todo lo que necesitas para tu primer bebé',
    template: '%s · Primerizos',
  },
  description: SITE.description,
  applicationName: SITE.name,
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  openGraph: { siteName: SITE.name, locale: 'es', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f9f4ee' },
    { media: '(prefers-color-scheme: dark)', color: '#120c09' },
  ],
  width: 'device-width',
  initialScale: 1,
  // Sin maximumScale: bloquear el zoom rompe la accesibilidad para quien
  // necesita acercar, y en una app que se usa a las 3 de la mañana importa.
  viewportFit: 'cover',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(appJsonLd()) }}
        />
      </head>
      <body className={`${sans.variable} ${serif.variable} font-sans antialiased`}>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
