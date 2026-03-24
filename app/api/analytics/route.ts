import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

const adminClient = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

export async function POST(request: NextRequest) {
  try {
    const { event_type, event_data, page, session_id } = await request.json();
    if (!event_type) return NextResponse.json({ ok: true });

    const db = adminClient();

    // Resolve authenticated user from Bearer token (optional)
    let userId: string | null = null;
    const auth = request.headers.get('authorization');
    if (auth?.startsWith('Bearer ')) {
      const { data: { user } } = await db.auth.getUser(auth.slice(7));
      userId = user?.id ?? null;
    }

    // Insert event (non-blocking — fire and forget from client perspective)
    await db.from('user_events').insert({
      user_id:    userId,
      session_id: session_id ?? null,
      event_type,
      event_data: event_data ?? {},
      page:       page ?? null,
    });

    // Upsert session record
    if (session_id) {
      const { data: existing } = await db
        .from('user_sessions')
        .select('events_count, pages_visited, user_id')
        .eq('id', session_id)
        .maybeSingle();

      if (existing) {
        const pages: string[] = existing.pages_visited ?? [];
        if (page && !pages.includes(page)) pages.push(page);
        await db.from('user_sessions').update({
          last_seen_at:  new Date().toISOString(),
          events_count:  (existing.events_count ?? 0) + 1,
          pages_visited: pages,
          // Attach user_id the first time we see an authenticated event
          ...(userId && !existing.user_id ? { user_id: userId } : {}),
        }).eq('id', session_id);
      } else {
        await db.from('user_sessions').insert({
          id:            session_id,
          user_id:       userId,
          events_count:  1,
          pages_visited: page ? [page] : [],
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    // Analytics must never return an error to the client
    return NextResponse.json({ ok: true });
  }
}
