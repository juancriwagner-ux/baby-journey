import { Loader2 } from 'lucide-react';

/**
 * Se muestra al instante al navegar entre pestañas mientras la página
 * siguiente carga sus datos en el servidor. Sin esto, tocar un ícono de
 * abajo no daba ninguna señal hasta que la respuesta completa llegaba —
 * se sentía roto, aunque el servidor respondiera rápido.
 */
export function RouteLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  );
}
