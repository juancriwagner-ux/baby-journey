'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/lib/types/database';

/**
 * Cliente de Supabase para el navegador.
 *
 * `createBrowserClient` devuelve siempre la misma instancia (memoiza
 * internamente), así que llamarlo en cada componente no crea conexiones extra.
 */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
