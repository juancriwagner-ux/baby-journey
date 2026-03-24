-- ─── Analytics: event tracking ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_events (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID,                          -- nullable: anonymous events ok
  session_id  TEXT,
  event_type  TEXT NOT NULL,
  event_data  JSONB DEFAULT '{}',
  page        TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Analytics: session tracking ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_sessions (
  id            TEXT PRIMARY KEY,            -- client-generated UUID
  user_id       UUID,
  started_at    TIMESTAMPTZ DEFAULT NOW(),
  last_seen_at  TIMESTAMPTZ DEFAULT NOW(),
  events_count  INTEGER DEFAULT 0,
  pages_visited TEXT[] DEFAULT '{}'
);

-- ─── Indexes ──────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_user_events_created_at  ON public.user_events(created_at);
CREATE INDEX IF NOT EXISTS idx_user_events_user_id     ON public.user_events(user_id);
CREATE INDEX IF NOT EXISTS idx_user_events_event_type  ON public.user_events(event_type);
CREATE INDEX IF NOT EXISTS idx_user_sessions_started   ON public.user_sessions(started_at);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id   ON public.user_sessions(user_id);

-- ─── RLS: all access goes through service role (API routes) ───────────────────
ALTER TABLE public.user_events   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
