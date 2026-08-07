import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import type { Database } from '@/lib/types/database';

/**
 * Cliente de Supabase para Server Components, Server Actions y Route Handlers.
 * Respeta RLS: actúa como el usuario que hizo la petición.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Los Server Components no pueden escribir cookies. El middleware
            // ya refrescó la sesión, así que esto se puede ignorar sin riesgo.
          }
        },
      },
    },
  );
}

/**
 * Cliente con service_role: se salta RLS por completo.
 *
 * Úsalo SOLO en webhooks y tareas de servidor donde no hay un usuario
 * autenticado. Nunca lo expongas a un Route Handler que reciba input del
 * cliente sin validar a quién pertenece el recurso.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error(
      'Falta SUPABASE_SERVICE_ROLE_KEY. Los webhooks de pago no pueden funcionar sin ella.',
    );
  }

  return createSupabaseClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
