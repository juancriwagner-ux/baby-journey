import { cn } from '@/lib/utils';

/**
 * Marca de Primerizos: un arco que sostiene un círculo — un brazo acunando.
 * Un sello de tinta, no un ícono de app: fondo tinta (foreground), no un
 * color de marca vistoso, para que quede a tono con el diario de tinta y
 * papel en vez de leerse como una insignia de SaaS.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={cn('size-8', className)} aria-hidden="true">
      <rect width="48" height="48" rx="6" className="fill-foreground" />
      <path
        d="M13 21c0 8.5 4.9 14 11 14s11-5.5 11-14"
        stroke="currentColor"
        className="text-background"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx="24" cy="16" r="4.5" className="fill-current text-background" />
    </svg>
  );
}

export function LogoWordmark({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <Logo className="size-8" />
      <span className="font-serif text-lg font-medium tracking-tight">Primerizos</span>
    </span>
  );
}
