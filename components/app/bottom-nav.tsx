'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookImage, HeartPulse, House, ListChecks, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/inicio', label: 'Inicio', Icon: House },
  { href: '/lista',  label: 'Lista',  Icon: ListChecks },
  { href: '/salud',  label: 'Salud',  Icon: HeartPulse },
  { href: '/album',  label: 'Álbum',  Icon: BookImage },
  { href: '/ajustes', label: 'Ajustes', Icon: Settings },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/85 backdrop-blur-lg md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto flex max-w-lg">
        {TABS.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  // 56px de alto: el mínimo cómodo para tocar con el pulgar
                  'flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-[color,transform] active:scale-90',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className={cn('size-5', active && 'fill-primary/15')} strokeWidth={active ? 2.4 : 2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** La misma navegación como barra lateral en pantallas grandes. */
export function SideNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navegación principal" className="hidden w-56 shrink-0 md:block">
      <ul className="sticky top-24 space-y-1">
        {TABS.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
