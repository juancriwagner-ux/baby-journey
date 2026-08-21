import Link from 'next/link';
import type { Child } from '@/lib/types/database';
import { cn } from '@/lib/utils';

/**
 * Invisible para la inmensa mayoría de familias (un solo hijo). Aparece
 * recién cuando hay más de uno, para que Inicio/Salud/Álbum dejen de
 * asumir en silencio que siempre es el primero.
 */
export function ChildSwitcher({
  childrenList, activeId, basePath, extraParams,
}: {
  childrenList: Child[];
  activeId: string;
  basePath: string;
  extraParams?: Record<string, string>;
}) {
  if (childrenList.length < 2) return null;

  return (
    <div role="tablist" aria-label="Cambiar de hijo" className="flex gap-1.5 overflow-x-auto pb-1">
      {childrenList.map((child) => {
        const active = child.id === activeId;
        const params = new URLSearchParams({ ...extraParams, child: child.id });
        return (
          <Link
            key={child.id}
            href={`${basePath}?${params.toString()}`}
            role="tab"
            aria-selected={active}
            className={cn(
              'flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
              active
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:border-foreground/25',
            )}
          >
            <span aria-hidden="true">{child.avatar_emoji}</span>
            {child.name}
          </Link>
        );
      })}
    </div>
  );
}
