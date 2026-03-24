import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

const ADMIN_EMAILS = (process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? '')
  .split(',').map(e => e.trim()).filter(Boolean);

const adminClient = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

export async function GET(request: NextRequest) {
  // ── Auth guard ──────────────────────────────────────────────────────────────
  const auth = request.headers.get('authorization');
  if (!auth?.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = adminClient();
  const { data: { user } } = await db.auth.getUser(auth.slice(7));
  if (!user?.email || !ADMIN_EMAILS.includes(user.email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // ── Time boundaries ─────────────────────────────────────────────────────────
  const now            = new Date();
  const today          = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekAgo        = new Date(today.getTime() - 7  * 86_400_000);
  const monthStart     = new Date(now.getFullYear(), now.getMonth(), 1);
  const thirtyDaysAgo  = new Date(today.getTime() - 30 * 86_400_000);

  // ── 1. Registered users (auth.admin) ────────────────────────────────────────
  const { data: { users: authUsers } } = await db.auth.admin.listUsers({ perPage: 1000 });
  const totalUsers    = authUsers.length;
  const newToday      = authUsers.filter(u => new Date(u.created_at) >= today).length;
  const newThisWeek   = authUsers.filter(u => new Date(u.created_at) >= weekAgo).length;
  const newThisMonth  = authUsers.filter(u => new Date(u.created_at) >= monthStart).length;

  // User growth — last 30 days (one bar per day)
  const userGrowth = Array.from({ length: 30 }, (_, i) => {
    const day     = new Date(thirtyDaysAgo.getTime() + i * 86_400_000);
    const nextDay = new Date(day.getTime() + 86_400_000);
    return {
      label: day.toLocaleDateString('es', { day: 'numeric', month: 'short' }),
      count: authUsers.filter(u => {
        const d = new Date(u.created_at);
        return d >= day && d < nextDay;
      }).length,
    };
  });

  // ── 2. Events (last 30 days) ─────────────────────────────────────────────────
  const { data: events30d } = await db
    .from('user_events')
    .select('event_type, event_data, user_id, created_at')
    .gte('created_at', thirtyDaysAgo.toISOString());

  const allEvents  = events30d ?? [];
  const events7d   = allEvents.filter(e => new Date(e.created_at) >= weekAgo);
  const eventsToday = allEvents.filter(e => new Date(e.created_at) >= today);

  // DAU / WAU (distinct authenticated users)
  const dau = new Set(eventsToday.filter(e => e.user_id).map(e => e.user_id)).size;
  const wau = new Set(events7d.filter(e => e.user_id).map(e => e.user_id)).size;

  // Event type distribution
  const byType: Record<string, number> = {};
  allEvents.forEach(e => { byType[e.event_type] = (byType[e.event_type] ?? 0) + 1; });

  // Tab / feature usage
  const byTab: Record<string, number> = {};
  allEvents
    .filter(e => e.event_type === 'tab_view')
    .forEach(e => {
      const tab = (e.event_data?.tab as string) ?? 'unknown';
      byTab[tab] = (byTab[tab] ?? 0) + 1;
    });

  // Daily events — last 7 days
  const dailyEvents = Array.from({ length: 7 }, (_, i) => {
    const day     = new Date(today.getTime() - (6 - i) * 86_400_000);
    const nextDay = new Date(day.getTime() + 86_400_000);
    return {
      label: day.toLocaleDateString('es', { weekday: 'short', day: 'numeric' }),
      count: allEvents.filter(e => {
        const d = new Date(e.created_at);
        return d >= day && d < nextDay;
      }).length,
    };
  });

  // ── 3. Sessions ──────────────────────────────────────────────────────────────
  const { data: sessions, count: totalSessions } = await db
    .from('user_sessions')
    .select('started_at, events_count', { count: 'exact' });

  const sessionsToday    = (sessions ?? []).filter(s => new Date(s.started_at) >= today).length;
  const sessionsThisWeek = (sessions ?? []).filter(s => new Date(s.started_at) >= weekAgo).length;
  const avgEventsPerSession =
    sessions?.length
      ? +(sessions.reduce((sum, s) => sum + (s.events_count ?? 0), 0) / sessions.length).toFixed(1)
      : 0;

  return NextResponse.json({
    users:    { total: totalUsers, newToday, newThisWeek, newThisMonth, growth: userGrowth },
    events:   { today: eventsToday.length, thisWeek: events7d.length, total: allEvents.length, byType, byTab, daily: dailyEvents },
    sessions: { total: totalSessions ?? 0, today: sessionsToday, thisWeek: sessionsThisWeek, avgEvents: avgEventsPerSession },
    activity: { dau, wau },
  });
}
