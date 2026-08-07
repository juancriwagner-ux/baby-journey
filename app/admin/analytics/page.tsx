'use client';
import Link from 'next/link';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { RefreshCw, Users, Activity, BarChart2, Zap, ArrowLeft, TrendingUp } from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Stats {
  users: {
    total: number; newToday: number; newThisWeek: number; newThisMonth: number;
    growth: { label: string; count: number }[];
  };
  events: {
    today: number; thisWeek: number; total: number;
    byType: Record<string, number>;
    byTab: Record<string, number>;
    daily: { label: string; count: number }[];
  };
  sessions: { total: number; today: number; thisWeek: number; avgEvents: number };
  activity: { dau: number; wau: number };
}

// ─── Bar chart (CSS-only) ─────────────────────────────────────────────────────
const BarChart = ({ data, color = 'bg-rose-400' }: { data: { label: string; count: number }[]; color?: string }) => {
  const max = Math.max(...data.map(d => d.count), 1);
  return (
    <div className="flex items-end gap-1 h-24 w-full">
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
          <span className="text-[9px] text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity font-medium">{d.count}</span>
          <div className="w-full flex items-end" style={{ height: '72px' }}>
            <div
              className={`w-full rounded-t-sm ${color} transition-all duration-500`}
              style={{ height: `${Math.max((d.count / max) * 72, d.count > 0 ? 3 : 0)}px` }}
            />
          </div>
          <span className="text-[8px] text-gray-400 truncate w-full text-center leading-none">{d.label}</span>
        </div>
      ))}
    </div>
  );
};

// ─── Horizontal bar ───────────────────────────────────────────────────────────
const HBar = ({ label, value, max, color = 'from-rose-400 to-pink-400' }: {
  label: string; value: number; max: number; color?: string;
}) => (
  <div className="flex items-center gap-3">
    <span className="text-xs text-gray-600 w-28 truncate capitalize">{label}</span>
    <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
      <div
        className={`h-full bg-gradient-to-r ${color} rounded-full transition-all duration-700`}
        style={{ width: `${max > 0 ? (value / max) * 100 : 0}%` }}
      />
    </div>
    <span className="text-xs font-bold text-gray-700 w-8 text-right">{value}</span>
  </div>
);

// ─── KPI card ─────────────────────────────────────────────────────────────────
const KpiCard = ({ icon, title, value, sub, subLabel, gradient }: {
  icon: React.ReactNode; title: string; value: number | string; sub?: number | string;
  subLabel?: string; gradient: string;
}) => (
  <div className={`bg-gradient-to-br ${gradient} rounded-2xl p-4 text-white shadow-md`}>
    <div className="flex items-center justify-between mb-2">
      <span className="opacity-80 text-xs font-medium uppercase tracking-wide">{title}</span>
      <div className="opacity-70">{icon}</div>
    </div>
    <div className="text-3xl font-bold leading-none">{value}</div>
    {sub !== undefined && (
      <div className="mt-1.5 text-xs opacity-80">
        <span className="font-semibold">+{sub}</span> {subLabel}
      </div>
    )}
  </div>
);

// ─── Tab labels ───────────────────────────────────────────────────────────────
const TAB_LABELS: Record<string, string> = {
  home: '🏠 Inicio', children: '👶 Mis Hijos', checklist: '✅ Lista',
  gallery: '📸 Fotos', blog: '📖 Blog',
};

const EVENT_LABELS: Record<string, string> = {
  tab_view: '🗂 Cambio de pestaña', login: '🔐 Inicio de sesión',
  logout: '🚪 Cierre de sesión', checklist_item_checked: '✅ Item marcado',
  checklist_item_unchecked: '☑️ Item desmarcado', session_start: '▶️ Sesión iniciada',
};

// ─── Dashboard ────────────────────────────────────────────────────────────────
export default function AnalyticsDashboard() {
  const [stats, setStats]       = useState<Stats | null>(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const fetchStats = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setError('No autenticado. Por favor inicia sesión.'); setLoading(false); return; }

      const res = await fetch('/api/admin/analytics', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.status === 403) { setError('Acceso denegado. Solo el administrador puede ver esto.'); setLoading(false); return; }
      if (!res.ok) throw new Error('Error al cargar estadísticas');

      setStats(await res.json());
      setLastRefresh(new Date());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  if (loading) return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-pink-50 to-purple-50 flex items-center justify-center">
      <div className="text-center space-y-3">
        <div className="text-5xl animate-bounce">📊</div>
        <p className="text-rose-400 font-medium">Cargando analytics...</p>
      </div>
    </div>
  );

  if (error) return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 to-purple-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-8 shadow-xl border border-red-100 max-w-sm text-center">
        <div className="text-4xl mb-4">⛔</div>
        <p className="text-gray-700 font-medium mb-4">{error}</p>
        <Link href="/" className="text-rose-400 text-sm font-semibold hover:underline">← Volver a la app</Link>
      </div>
    </div>
  );

  if (!stats) return null;

  const { users, events, sessions, activity } = stats;
  const dauPct = users.total > 0 ? Math.round((activity.dau / users.total) * 100) : 0;
  const wauPct = users.total > 0 ? Math.round((activity.wau / users.total) * 100) : 0;

  const tabMax  = Math.max(...Object.values(events.byTab), 1);
  const typeMax = Math.max(...Object.values(events.byType), 1);

  const tabColors = ['from-rose-400 to-pink-400', 'from-purple-400 to-violet-400', 'from-blue-400 to-cyan-400', 'from-amber-400 to-orange-400', 'from-green-400 to-emerald-400'];

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-pink-50 to-purple-50">
      {/* Header */}
      <div className="bg-white border-b border-pink-100 shadow-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-rose-400 transition-colors bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-200 hover:border-rose-200">
              <ArrowLeft className="h-3.5 w-3.5" /> App
            </Link>
            <div className="flex items-center gap-2">
              <BarChart2 className="h-5 w-5 text-rose-400" />
              <div>
                <h1 className="text-sm font-bold text-gray-800 leading-none">Analytics</h1>
                <p className="text-[10px] text-gray-400">Baby Journey</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {lastRefresh && (
              <span className="text-[10px] text-gray-400 hidden sm:block">
                Actualizado {lastRefresh.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <button onClick={fetchStats}
              className="flex items-center gap-1.5 text-xs text-gray-600 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-200 hover:border-rose-200 hover:text-rose-400 transition-all">
              <RefreshCw className="h-3.5 w-3.5" /> Actualizar
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">

        {/* ── KPIs ── */}
        <div>
          <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-3">Métricas clave</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <KpiCard icon={<Users className="h-4 w-4" />}    title="Usuarios"   value={users.total}    sub={users.newToday}    subLabel="hoy"    gradient="from-rose-400 to-pink-500" />
            <KpiCard icon={<Activity className="h-4 w-4" />} title="Sesiones"   value={sessions.total} sub={sessions.today}    subLabel="hoy"    gradient="from-purple-400 to-violet-500" />
            <KpiCard icon={<Zap className="h-4 w-4" />}      title="DAU"        value={activity.dau}   sub={dauPct}            subLabel="% usuarios" gradient="from-blue-400 to-cyan-500" />
            <KpiCard icon={<TrendingUp className="h-4 w-4" />} title="WAU"      value={activity.wau}   sub={wauPct}            subLabel="% usuarios" gradient="from-amber-400 to-orange-500" />
          </div>
        </div>

        {/* ── Secondary stats ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Nuevos esta semana',   value: users.newThisWeek,    color: 'text-rose-500' },
            { label: 'Nuevos este mes',      value: users.newThisMonth,   color: 'text-purple-500' },
            { label: 'Eventos hoy',          value: events.today,         color: 'text-blue-500' },
            { label: 'Eventos esta semana',  value: events.thisWeek,      color: 'text-amber-500' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-white rounded-2xl border border-pink-100 p-4 shadow-sm">
              <p className={`text-2xl font-bold ${color}`}>{value}</p>
              <p className="text-[11px] text-gray-500 mt-0.5 leading-tight">{label}</p>
            </div>
          ))}
        </div>

        {/* ── Actividad diaria (últimos 7 días) ── */}
        <div className="bg-white rounded-3xl border border-pink-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-800 text-sm">Actividad — últimos 7 días</h2>
            <span className="text-xs text-gray-400 bg-gray-50 px-2.5 py-1 rounded-full border border-gray-100">{events.thisWeek} eventos</span>
          </div>
          <BarChart data={events.daily} color="bg-rose-400" />
        </div>

        {/* ── Navegación por funcionalidades ── */}
        <div className="bg-white rounded-3xl border border-pink-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-800 text-sm">Navegación por sección</h2>
            <span className="text-xs text-gray-400">últimos 30 días</span>
          </div>
          {Object.keys(events.byTab).length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">Sin datos aún — los datos aparecerán cuando los usuarios naveguen la app.</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(events.byTab)
                .sort(([, a], [, b]) => b - a)
                .map(([tab, count], i) => (
                  <HBar
                    key={tab}
                    label={TAB_LABELS[tab] ?? tab}
                    value={count}
                    max={tabMax}
                    color={tabColors[i % tabColors.length]}
                  />
                ))}
            </div>
          )}
        </div>

        {/* ── Distribución de eventos ── */}
        <div className="bg-white rounded-3xl border border-pink-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-800 text-sm">Tipos de eventos</h2>
            <span className="text-xs text-gray-400">{events.total} total</span>
          </div>
          {Object.keys(events.byType).length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">Sin eventos registrados aún.</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(events.byType)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 8)
                .map(([type, count]) => (
                  <HBar
                    key={type}
                    label={EVENT_LABELS[type] ?? type}
                    value={count}
                    max={typeMax}
                    color="from-purple-400 to-violet-400"
                  />
                ))}
            </div>
          )}
        </div>

        {/* ── Crecimiento de usuarios (30 días) ── */}
        <div className="bg-white rounded-3xl border border-pink-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-800 text-sm">Crecimiento de usuarios — 30 días</h2>
            <span className="text-xs text-gray-400 bg-gray-50 px-2.5 py-1 rounded-full border border-gray-100">{users.total} total</span>
          </div>
          <BarChart data={users.growth} color="bg-purple-400" />
        </div>

        {/* ── Resumen de salud ── */}
        <div className="bg-white rounded-3xl border border-pink-100 shadow-sm p-5">
          <h2 className="font-bold text-gray-800 text-sm mb-4">Salud de la app</h2>
          <div className="grid grid-cols-2 gap-4">
            {[
              { label: 'Promedio eventos/sesión', value: sessions.avgEvents,    suffix: 'eventos', good: sessions.avgEvents >= 3 },
              { label: 'Sesiones esta semana',    value: sessions.thisWeek,     suffix: '',        good: sessions.thisWeek > 0 },
              { label: 'Retención DAU/Total',     value: `${dauPct}%`,          suffix: '',        good: dauPct >= 10 },
              { label: 'Retención WAU/Total',     value: `${wauPct}%`,          suffix: '',        good: wauPct >= 20 },
            ].map(({ label, value, good }) => (
              <div key={label} className="flex items-start gap-3">
                <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${good ? 'bg-green-400' : 'bg-amber-400'}`} />
                <div>
                  <p className="text-base font-bold text-gray-800">{value}</p>
                  <p className="text-[11px] text-gray-500 leading-tight">{label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-center text-[10px] text-gray-300 pb-4">
          Baby Journey Analytics · Solo visible para administradores
        </p>
      </div>
    </div>
  );
}
