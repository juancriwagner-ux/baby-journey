/**
 * Baby Journey — client-side analytics utility.
 * Fire-and-forget: analytics must NEVER break the app.
 */

const SESSION_KEY = 'bj_sid';

/** Returns a stable session ID for this browser tab (resets when tab closes). */
function getSessionId(): string {
  if (typeof window === 'undefined') return '';
  let sid = sessionStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
    sessionStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

/**
 * Track any event.
 * @param eventType  e.g. 'tab_view', 'login', 'checklist_item_checked'
 * @param eventData  arbitrary JSON payload
 * @param page       defaults to window.location.pathname
 */
export async function trackEvent(
  eventType: string,
  eventData: Record<string, unknown> = {},
  page?: string,
): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    // Lazily resolve auth token — won't fail if user is not logged in
    let token: string | undefined;
    try {
      const { supabase } = await import('./supabase');
      const { data: { session } } = await supabase.auth.getSession();
      token = session?.access_token ?? undefined;
    } catch { /* ignore */ }

    fetch('/api/analytics', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        event_type:  eventType,
        event_data:  eventData,
        page:        page ?? window.location.pathname,
        session_id:  getSessionId(),
      }),
      keepalive: true, // survives page unload
    }).catch(() => {});
  } catch { /* analytics never breaks the app */ }
}
