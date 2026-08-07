import { cn } from '@/lib/utils';

/**
 * Marca de Primerizos: un arco que sostiene un círculo — un brazo acunando.
 * Formas simples a propósito: tiene que seguir leyéndose a 16px en la pestaña
 * del navegador y en el ícono de la pantalla de inicio.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={cn('size-8', className)} aria-hidden="true">
      <rect width="48" height="48" rx="12" className="fill-primary" />
      <path
        d="M13 21c0 8.5 4.9 14 11 14s11-5.5 11-14"
        stroke="currentColor"
        className="text-primary-foreground"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx="24" cy="16" r="4.5" className="fill-current text-primary-foreground" />
    </svg>
  );
}

export function LogoWordmark({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <Logo className="size-8" />
      <span className="text-lg font-semibold tracking-tight">Primerizos</span>
    </span>
  );
}
