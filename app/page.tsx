'use client';
import React, { useState, useEffect } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabase';
import { trackEvent } from '@/lib/analytics';
import type { User } from '@supabase/supabase-js';
import {
  Camera, LogOut, X, Search, Heart, Trophy, Sparkles,
  ImageIcon, ListChecks, Eye, EyeOff, Plus, Pencil,
  Trash2, BookOpen, Baby, ChevronDown, Upload, ArrowRight, Home,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────
type Child    = { id: string; user_id: string; name: string; birth_date: string; gender: 'male' | 'female' | 'other'; avatar_emoji: string; created_at: string };
type Photo    = { id: string; url: string; month: number; date: string; user_id: string; child_id?: string };
type BlogPost = { id: string; user_id: string; title: string; content: string; category: string; image_url?: string; created_at: string };
type Tab      = 'home' | 'children' | 'checklist' | 'gallery' | 'blog';

// ─── Constants ────────────────────────────────────────────────────────────────
const ADMIN_EMAIL  = process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? '';
const ADMIN_EMAILS = (process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? ADMIN_EMAIL).split(',').map(e => e.trim());
const isAdminEmail = (email?: string | null) => !!email && ADMIN_EMAILS.includes(email);

const CATEGORIES: Record<string, { icon: string; color: string; items: string[] }> = {
  'Alimentación':       { icon: '🍼', color: 'from-orange-50 to-amber-50 border-amber-200',    items: ['Biberones y tetinas','Cepillo para biberones','Extractor de leche','Protectores de lactancia','Almohada de lactancia','Paños para eructos','Baberos','Silla alta','Cucharitas para bebé','Fórmula (si no lacta)'] },
  'Pañales y cambio':   { icon: '🧷', color: 'from-yellow-50 to-lime-50 border-lime-200',      items: ['Pañales recién nacido y talla 1','Toallitas húmedas','Crema para rozaduras','Cambiador','Bolsa pañalera','Cubo para pañales','Cambiador portátil'] },
  'Ropa':               { icon: '👗', color: 'from-pink-50 to-rose-50 border-rose-200',        items: ['Bodys (6-8 unidades)','Pijamas y mamelucos (6-8)','Calcetines y patucos','Gorros','Manoplas','Ropa de abrigo','Zapatitos suaves','Detergente suave para bebé'] },
  'Sueño':              { icon: '😴', color: 'from-indigo-50 to-violet-50 border-violet-200',  items: ['Cuna o moisés','Colchón firme','Protector de colchón','Sábanas ajustables (2-3)','Sacos de dormir/swaddles','Monitor de bebé','Máquina de ruido blanco','Chupetes'] },
  'Baño y cuidado':     { icon: '🛁', color: 'from-sky-50 to-cyan-50 border-cyan-200',        items: ['Bañera de bebé','Jabón y champú suave','Toallitas de baño','Toallas con capucha','Crema hidratante','Cortaúñas','Cepillo y peine suave','Termómetro digital','Aspirador nasal'] },
  'Salud y seguridad':  { icon: '🏥', color: 'from-green-50 to-emerald-50 border-emerald-200', items: ['Botiquín de primeros auxilios','Medicamentos (aprobados por pediatra)','Tapas para enchufes','Seguros para muebles','Barrera de seguridad','Silla de coche','Cochecito','Portabebés/fular'] },
  'Juego y desarrollo': { icon: '🎮', color: 'from-fuchsia-50 to-purple-50 border-purple-200', items: ['Gimnasio de actividades','Juguetes para su edad','Libros de tela','Hamaca o columpio','Mordedores','Móvil para cuna'] },
};

const MONTH_LABELS  = ['Recién nacido','1 mes','2 meses','3 meses','4 meses','5 meses','6 meses','7 meses','8 meses','9 meses','10 meses','11 meses','12 meses'];
const MONTH_EMOJIS  = ['👶','🌱','😊','🎶','🙌','🌟','🐣','🌈','🎯','🦁','🎉','💫','🎂'];
const CHILD_EMOJIS  = ['👶','🐣','🌟','🦁','🐻','🌸','🦋','🌈','⭐','💫','🍀','🦄','🐥','🌺','🎀','🐠'];
const BLOG_CATEGORIES = ['Nutrición','Desarrollo','Sueño','Salud','Lactancia','Crianza','Recetas','Consejos'];

const SAMPLE_POSTS = [
  {
    title: 'Alergias alimentarias en bebés: señales y prevención',
    category: 'Salud',
    content: `Las alergias alimentarias afectan al 6–8% de los bebés. El diagnóstico temprano marca la diferencia en su calidad de vida.

## Alimentos de mayor riesgo
• Leche de vaca y derivados
• Huevos
• Maní y frutos secos
• Trigo y gluten
• Soja y mariscos

## Señales de alerta
• Urticaria o ronchas en la piel
• Vómitos o diarrea frecuente
• Dificultad para respirar
• Hinchazón en labios o cara

## Cómo introducir sólidos con seguridad
Introduce un alimento nuevo cada 3–5 días para detectar reacciones. Consulta siempre con tu pediatra antes de agregar alimentos de alto riesgo. Ante cualquier reacción, acude al médico de inmediato.`,
  },
  {
    title: 'Tips para que tu bebé duerma mejor toda la noche',
    category: 'Sueño',
    content: `El sueño es esencial para el desarrollo de tu bebé. Con una rutina consistente, muchos logran dormir períodos más largos desde los 4–6 meses.

## Crea una rutina nocturna
• Baño tibio a la misma hora cada noche
• Masaje suave con crema
• Cuento o canción de cuna
• Apagar luces y reducir estímulos

## Ambiente ideal para dormir
• Habitación oscura y tranquila
• Temperatura entre 18–20°C
• Ruido blanco si hay distracciones externas
• Siempre boca arriba para reducir el riesgo de muerte súbita

## Consejo extra
Aprende a distinguir el llanto de hambre, dolor o cansancio para responder con precisión. ¡Paciencia mamá, pronto dormirán toda la noche!`,
  },
  {
    title: '5 actividades para entretener a tu bebé de 3 meses',
    category: 'Desarrollo',
    content: `A los 3 meses tu bebé está más despierto y curioso que nunca. Estas actividades estimulan su desarrollo de forma divertida y sencilla.

## 5 actividades recomendadas
1. Tummy time — Boca abajo 2–3 veces al día para fortalecer cuello y espalda.
2. Estimulación visual — Muéstrale objetos de colores brillantes y contrastantes.
3. Habla y canta — Conversar y hacer muecas desarrolla el lenguaje y el vínculo.
4. Juguetes sensoriales — Sonajeros y texturas distintas despiertan sus sentidos.
5. Musicoterapia — Canciones infantiles y ritmos suaves que los bebés adoran.

## Recuerda
Cada bebé tiene su propio ritmo. Celebra cada pequeño logro, son los primeros pasos de un gran viaje.`,
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
const calcAge = (birthDate: string) => {
  const months = Math.floor((Date.now() - new Date(birthDate).getTime()) / (1000 * 60 * 60 * 24 * 30.44));
  if (months < 1) return 'Recién nacido';
  if (months < 12) return `${months} ${months === 1 ? 'mes' : 'meses'}`;
  const y = Math.floor(months / 12), m = months % 12;
  return m === 0 ? `${y} ${y === 1 ? 'año' : 'años'}` : `${y}a ${m}m`;
};

const isTableMissing = (e: { code?: string; message?: string } | null) =>
  e?.code === '42P01' || e?.message?.includes('does not exist');

const CAT_COLORS: Record<string, string> = {
  Nutrición:'bg-orange-100 text-orange-700', Desarrollo:'bg-blue-100 text-blue-700',
  Sueño:'bg-indigo-100 text-indigo-700', Salud:'bg-green-100 text-green-700',
  Lactancia:'bg-pink-100 text-pink-700', Crianza:'bg-purple-100 text-purple-700',
  Recetas:'bg-amber-100 text-amber-700', Consejos:'bg-rose-100 text-rose-700',
};

// ─── Blog Content Renderer ────────────────────────────────────────────────────
const BlogContent = ({ content, expanded }: { content: string; expanded: boolean }) => {
  const lines = content.split('\n').filter(l => l.trim() !== '');

  if (!expanded) {
    const intro = lines.find(l => !l.trim().startsWith('##') && !l.trim().startsWith('•') && !l.trim().startsWith('*') && !/^\d+\./.test(l.trim())) ?? lines[0];
    return <p className="text-sm text-gray-600 leading-relaxed line-clamp-3">{intro}</p>;
  }

  const elements: React.ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (line.startsWith('## ')) {
      elements.push(
        <div key={i} className="flex items-center gap-2 mt-4 mb-2">
          <div className="w-1 h-5 bg-gradient-to-b from-rose-400 to-pink-400 rounded-full flex-shrink-0" />
          <h4 className="font-bold text-gray-800 text-sm">{line.slice(3)}</h4>
        </div>
      );
      i++;
    } else if (line.startsWith('• ') || line.startsWith('* ')) {
      const items: string[] = [];
      while (i < lines.length && (lines[i].trim().startsWith('• ') || lines[i].trim().startsWith('* '))) {
        items.push(lines[i].trim().slice(2));
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} className="space-y-1.5 my-1 pl-1">
          {items.map((item, j) => (
            <li key={j} className="flex items-start gap-2.5 text-sm text-gray-600">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 mt-2 flex-shrink-0" />
              {item}
            </li>
          ))}
        </ul>
      );
    } else if (/^\d+\./.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\./.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s*/, ''));
        i++;
      }
      elements.push(
        <ol key={`ol-${i}`} className="space-y-2 my-1.5">
          {items.map((item, j) => (
            <li key={j} className="flex items-start gap-2.5 text-sm text-gray-600">
              <span className="w-5 h-5 bg-rose-100 text-rose-500 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">{j + 1}</span>
              {item}
            </li>
          ))}
        </ol>
      );
    } else {
      elements.push(
        <p key={i} className="text-sm text-gray-600 leading-relaxed">{line}</p>
      );
      i++;
    }
  }
  return <div className="space-y-1">{elements}</div>;
};

// ─── Ad Banner ────────────────────────────────────────────────────────────────
const AdBanner = () => (
  <div className="w-full bg-gradient-to-r from-rose-400 via-pink-400 to-purple-400 py-2 px-4 text-center">
    <p className="text-white text-xs font-medium tracking-wide">
      ✨ <span className="font-bold">ESPACIO PUBLICITARIO</span> — Tu marca aquí, llega a miles de mamás ✨
    </p>
  </div>
);

// ─── Login ────────────────────────────────────────────────────────────────────
const LoginPage = ({ onLogin }: { onLogin: (u: User | null) => void }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isReg, setIsReg] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setError('');
    if (isReg) {
      const res = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const json = await res.json();
      if (!res.ok) { setError(json.error || 'Error al crear cuenta.'); }
      else { const { data, error } = await supabase.auth.signInWithPassword({ email, password }); if (error) setError(error.message); else { trackEvent('register'); onLogin(data.user); } }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message); else { trackEvent('login'); onLogin(data.user); }
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-pink-50 to-purple-50 flex flex-col">
      <AdBanner />
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <div className="text-7xl mb-4">👶</div>
            <h1 className="text-3xl font-bold text-rose-500 mb-1">Baby Journey</h1>
            <p className="text-gray-500 text-sm">El diario de tu bebé, siempre contigo 💕</p>
          </div>
          <div className="bg-white rounded-3xl shadow-xl shadow-pink-100 p-8 border border-pink-100">
            <h2 className="text-xl font-bold text-gray-800 mb-1">{isReg ? '¡Crea tu cuenta! 🌸' : '¡Bienvenida! 🌸'}</h2>
            <p className="text-gray-400 text-sm mb-6">{isReg ? 'Comienza el registro de tu bebé' : 'Continúa el registro de tu bebé'}</p>
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-600 mb-1 block">Email</label>
                <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@email.com" required className="rounded-xl border-pink-200" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-600 mb-1 block">Contraseña</label>
                <div className="relative">
                  <Input type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required className="rounded-xl border-pink-200 pr-10" />
                  <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-2.5 text-gray-400">
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              {error && <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3">{error}</div>}
              <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-400 to-pink-500 text-white font-semibold text-sm shadow-md disabled:opacity-60">
                {loading ? '⏳ Cargando...' : isReg ? '✨ Crear mi cuenta' : '💕 Ingresar'}
              </button>
            </form>
            <div className="mt-4 text-center">
              <button onClick={() => { setIsReg(!isReg); setError(''); }} className="text-sm text-rose-400 hover:text-rose-600 font-medium">
                {isReg ? '¿Ya tienes cuenta? Inicia sesión →' : '¿Primera vez? Regístrate gratis →'}
              </button>
            </div>
          </div>
          <p className="text-center text-xs text-gray-400 mt-6">Hecho con 💕 para mamás increíbles</p>
        </div>
      </div>
    </div>
  );
};

// ─── Home Section ─────────────────────────────────────────────────────────────
const HomeSection = ({ user, children, checkedItems, onNavigate, onActiveChildChange }: {
  user: User; children: Child[]; checkedItems: Record<string, boolean>; onNavigate: (tab: Tab) => void;
  onActiveChildChange: (c: Child) => void;
}) => {
  const [featuredPost, setFeaturedPost] = useState<BlogPost | null>(null);
  const [photoCount, setPhotoCount] = useState(0);

  useEffect(() => {
    supabase.from('blog_posts').select('*').order('created_at', { ascending: false }).limit(1)
      .then(({ data }) => { if (data && data.length > 0) setFeaturedPost(data[0]); });
    supabase.from('photos').select('id', { count: 'exact', head: true }).eq('user_id', user.id)
      .then(({ count }) => setPhotoCount(count ?? 0));
  }, [user.id]);

  const allItems     = Object.values(CATEGORIES).flatMap(c => c.items);
  const checkedCount = allItems.filter(i => checkedItems[i]).length;
  const progressPct  = Math.round((checkedCount / allItems.length) * 100);
  const firstName    = user.email?.split('@')[0] ?? 'mamá';

  return (
    <div className="space-y-5">
      {/* Welcome bar */}
      <div className="bg-gradient-to-r from-rose-400 to-pink-500 rounded-3xl px-5 py-4 text-white shadow-md shadow-rose-200 flex items-center justify-between">
        <div>
          <p className="text-rose-100 text-xs">¡Hola de nuevo! 👋</p>
          <h2 className="text-xl font-bold capitalize">{firstName}</h2>
        </div>
        {children.length > 0 && (
          <div className="flex gap-1.5 flex-wrap justify-end">
            {children.map(c => (
              <button key={c.id} onClick={() => { onActiveChildChange(c); onNavigate('children'); }}
                className="flex items-center gap-1 bg-white/20 backdrop-blur-sm hover:bg-white/30 active:scale-95 px-2.5 py-1 rounded-full text-xs font-medium transition-all">
                {c.avatar_emoji} {c.name}
              </button>
            ))}
          </div>
        )}
        {children.length === 0 && (
          <button onClick={() => onNavigate('children')} className="flex items-center gap-1 bg-white/20 px-3 py-1.5 rounded-full text-xs font-semibold">
            + Agregar bebé
          </button>
        )}
      </div>

      {/* Featured blog article — center stage */}
      <div>
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3 text-center">Artículo del blog</p>
        {featuredPost ? (
          <div className="bg-white rounded-3xl border border-pink-100 shadow-md overflow-hidden">
            {featuredPost.image_url && <img src={featuredPost.image_url} alt="" className="w-full h-48 object-cover" />}
            <div className="p-5">
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${CAT_COLORS[featuredPost.category] ?? 'bg-gray-100 text-gray-600'}`}>
                {featuredPost.category}
              </span>
              <h3 className="font-bold text-gray-800 mt-3 mb-2 text-lg leading-snug">{featuredPost.title}</h3>
              <p className="text-sm text-gray-600 leading-relaxed line-clamp-4">{featuredPost.content}</p>
              <button onClick={() => onNavigate('blog')} className="mt-4 w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-400 to-pink-400 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm">
                <BookOpen className="h-4 w-4" /> Ver todos los artículos
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => onNavigate('blog')} className="w-full bg-white rounded-3xl border-2 border-dashed border-purple-200 p-8 hover:border-purple-400 transition-all flex flex-col items-center gap-3">
            <div className="w-14 h-14 bg-purple-50 rounded-2xl flex items-center justify-center text-3xl">📖</div>
            <div className="text-center">
              <p className="font-semibold text-gray-700">Blog y consejos</p>
              <p className="text-xs text-gray-400 mt-0.5">Tips útiles para mamás primerizas</p>
            </div>
            <ArrowRight className="h-4 w-4 text-gray-300" />
          </button>
        )}
      </div>

      {/* Quick access: list + photos */}
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => onNavigate('checklist')} className="bg-white rounded-2xl border border-pink-100 p-4 text-left hover:border-rose-300 hover:shadow-md transition-all group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-2xl">✅</span>
            <ArrowRight className="h-4 w-4 text-gray-300 group-hover:text-rose-400 transition-colors" />
          </div>
          <p className="text-2xl font-bold text-gray-800">{progressPct}%</p>
          <p className="text-xs text-gray-500 font-medium mt-0.5">Mi lista</p>
          <p className="text-[10px] text-gray-400">{checkedCount}/{allItems.length} items</p>
          <div className="mt-2 h-1.5 bg-rose-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-rose-400 to-pink-400 rounded-full" style={{ width: `${progressPct}%` }} />
          </div>
        </button>

        <button onClick={() => onNavigate('gallery')} className="bg-white rounded-2xl border border-purple-100 p-4 text-left hover:border-purple-300 hover:shadow-md transition-all group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-2xl">📸</span>
            <ArrowRight className="h-4 w-4 text-gray-300 group-hover:text-purple-400 transition-colors" />
          </div>
          <p className="text-2xl font-bold text-gray-800">{photoCount}</p>
          <p className="text-xs text-gray-500 font-medium mt-0.5">Mis fotos</p>
          <p className="text-[10px] text-gray-400">{photoCount === 0 ? 'Agrega tu primer recuerdo' : photoCount === 1 ? '1 recuerdo guardado' : `${photoCount} recuerdos`}</p>
        </button>
      </div>

      <div className="text-center py-1">
        <p className="text-xs text-gray-400 flex items-center justify-center gap-1">
          Hecho con <Heart className="h-3 w-3 text-rose-400 fill-rose-400" /> para mamás increíbles
        </p>
      </div>
    </div>
  );
};

// ─── Children Section ─────────────────────────────────────────────────────────
const ChildrenSection = ({ userId, children, activeChild, onActiveChildChange, onChildrenChange, onNavigate }: {
  userId: string; children: Child[]; activeChild: Child | null;
  onActiveChildChange: (c: Child | null) => void; onChildrenChange: (c: Child[]) => void;
  onNavigate: (tab: Tab) => void;
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Child | null>(null);
  const [form, setForm] = useState({ name: '', birth_date: '', gender: 'female' as Child['gender'], avatar_emoji: '👶' });
  const [saving, setSaving] = useState(false);
  const [dbReady, setDbReady] = useState(true);

  const openAdd  = () => { setEditing(null); setForm({ name: '', birth_date: '', gender: 'female', avatar_emoji: '👶' }); setShowForm(true); };
  const openEdit = (c: Child) => { setEditing(c); setForm({ name: c.name, birth_date: c.birth_date, gender: c.gender, avatar_emoji: c.avatar_emoji }); setShowForm(true); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    if (editing) {
      const { error } = await supabase.from('children').update({ ...form }).eq('id', editing.id);
      if (!error) {
        const updated = children.map(c => c.id === editing.id ? { ...c, ...form } : c);
        onChildrenChange(updated);
        if (activeChild?.id === editing.id) onActiveChildChange({ ...activeChild, ...form });
      }
    } else {
      const { data, error } = await supabase.from('children').insert({ ...form, user_id: userId }).select().single();
      if (!error && data) { onChildrenChange([...children, data]); if (children.length === 0) onActiveChildChange(data); }
      if (error && isTableMissing(error)) setDbReady(false);
    }
    setSaving(false); setShowForm(false);
  };

  const remove = async (child: Child) => {
    if (!confirm(`¿Eliminar a ${child.name}?`)) return;
    await supabase.from('children').delete().eq('id', child.id);
    const updated = children.filter(c => c.id !== child.id);
    onChildrenChange(updated);
    if (activeChild?.id === child.id) onActiveChildChange(updated[0] ?? null);
  };

  if (!dbReady) return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-sm text-amber-800">
      <p className="font-bold mb-2">⚙️ Configuración pendiente</p>
      <p>Ejecuta la migración en Supabase → SQL Editor:</p>
      <p className="text-xs font-mono bg-amber-100 rounded p-2 mt-2">supabase/migrations/002_children_blog.sql</p>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-800">Mis hijos</h2>
          <p className="text-xs text-gray-400">{children.length === 0 ? 'Agrega tu primer hijo' : `${children.length} ${children.length === 1 ? 'hijo' : 'hijos'} registrado${children.length !== 1 ? 's' : ''}`}</p>
        </div>
        <button onClick={openAdd} className="flex items-center gap-1.5 bg-gradient-to-r from-rose-400 to-pink-500 text-white text-sm font-semibold px-4 py-2 rounded-xl shadow-md shadow-pink-200">
          <Plus className="h-4 w-4" /> Agregar
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-3xl border border-pink-200 shadow-lg p-5">
          <h3 className="font-bold text-gray-800 mb-4">{editing ? '✏️ Editar' : '✨ Agregar hijo'}</h3>
          <form onSubmit={save} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-600 mb-2 block">Avatar</label>
              <div className="flex flex-wrap gap-2">
                {CHILD_EMOJIS.map(em => (
                  <button key={em} type="button" onClick={() => setForm(f => ({ ...f, avatar_emoji: em }))}
                    className={`text-xl w-9 h-9 rounded-xl flex items-center justify-center transition-all ${form.avatar_emoji === em ? 'bg-rose-100 ring-2 ring-rose-400 scale-110' : 'bg-gray-50 hover:bg-rose-50'}`}>
                    {em}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-600 mb-1 block">Nombre</label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Nombre del bebé" required className="rounded-xl border-pink-200" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-600 mb-1 block">Fecha de nacimiento</label>
              <Input type="date" value={form.birth_date} onChange={e => setForm(f => ({ ...f, birth_date: e.target.value }))} required className="rounded-xl border-pink-200" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-600 mb-2 block">Género</label>
              <div className="flex gap-2">
                {([['female','👧 Niña'],['male','👦 Niño'],['other','🌈 Otro']] as const).map(([val, label]) => (
                  <button key={val} type="button" onClick={() => setForm(f => ({ ...f, gender: val }))}
                    className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all ${form.gender === val ? 'bg-rose-400 text-white' : 'bg-gray-100 text-gray-600 hover:bg-rose-50'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-500">Cancelar</button>
              <button type="submit" disabled={saving} className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-rose-400 to-pink-500 text-white text-sm font-semibold disabled:opacity-60">
                {saving ? 'Guardando...' : editing ? 'Guardar' : 'Agregar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {children.length === 0 && !showForm ? (
        <div className="text-center py-14 bg-white rounded-3xl border border-pink-100">
          <div className="text-5xl mb-3">👶</div>
          <p className="text-gray-500 font-medium">Sin hijos registrados</p>
          <p className="text-gray-400 text-sm mt-1">¡Agrega a tu bebé para empezar!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {children.map(child => (
            <div key={child.id} onClick={() => { onActiveChildChange(activeChild?.id === child.id ? null : child); if (activeChild?.id !== child.id) onNavigate('checklist'); }}
              className={`relative flex items-center gap-4 p-4 rounded-3xl border cursor-pointer transition-all ${activeChild?.id === child.id ? 'bg-gradient-to-r from-rose-50 to-pink-50 border-rose-300 shadow-md' : 'bg-white border-pink-100 hover:border-rose-200'}`}>
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl flex-shrink-0 ${activeChild?.id === child.id ? 'bg-rose-100' : 'bg-pink-50'}`}>
                {child.avatar_emoji}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-gray-800 text-lg">{child.name}</p>
                  {activeChild?.id === child.id && <span className="text-xs bg-rose-400 text-white px-2 py-0.5 rounded-full">Activo</span>}
                </div>
                <p className="text-sm text-gray-500">{calcAge(child.birth_date)}</p>
                <p className="text-xs text-gray-400 mt-0.5">{child.gender === 'female' ? '👧 Niña' : child.gender === 'male' ? '👦 Niño' : '🌈 Otrx'}</p>
              </div>
              <div className="flex gap-1 flex-shrink-0" onClick={e => e.stopPropagation()}>
                <button onClick={() => openEdit(child)} className="p-2 text-gray-400 hover:text-blue-400 hover:bg-blue-50 rounded-xl transition-all"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => remove(child)} className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-50 rounded-xl transition-all"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── Photo Gallery ────────────────────────────────────────────────────────────
const PhotoGallery = ({ userId, activeChild }: { userId: string; activeChild: Child | null }) => {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(0);
  const [uploading, setUploading] = useState(false);

  useEffect(() => { loadPhotos(); }, [userId, activeChild?.id]);

  const loadPhotos = async () => {
    let q = supabase.from('photos').select('*').eq('user_id', userId);
    if (activeChild) q = q.eq('child_id', activeChild.id);
    const { data, error } = await q;
    if (error?.code === '42703') { const { data: all } = await supabase.from('photos').select('*').eq('user_id', userId); setPhotos(all ?? []); }
    else setPhotos(data ?? []);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setUploading(true);
    const fileName = `${userId}/${Date.now()}-${file.name}`;
    const { error: upErr } = await supabase.storage.from('photos').upload(fileName, file);
    if (!upErr) {
      const { data: { publicUrl } } = supabase.storage.from('photos').getPublicUrl(fileName);
      const { data } = await supabase.from('photos').insert({ user_id: userId, url: publicUrl, month: selectedMonth, date: new Date().toLocaleDateString('es-ES'), ...(activeChild ? { child_id: activeChild.id } : {}) }).select();
      if (data) setPhotos(prev => [...prev, data[0]]);
    }
    setUploading(false);
  };

  const removePhoto = async (photoId: string, photoUrl: string) => {
    await supabase.storage.from('photos').remove([photoUrl.split('/photos/')[1]]);
    await supabase.from('photos').delete().eq('id', photoId);
    setPhotos(prev => prev.filter(p => p.id !== photoId));
  };

  const monthPhotos = photos.filter(p => p.month === selectedMonth);

  return (
    <div className="space-y-4">
      {activeChild && (
        <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-2xl p-3 flex items-center gap-2 border border-purple-100">
          <span className="text-2xl">{activeChild.avatar_emoji}</span>
          <p className="text-sm font-medium text-gray-700">Fotos de <span className="text-rose-500 font-bold">{activeChild.name}</span></p>
          <span className="ml-auto text-xs text-gray-500">{photos.length} foto{photos.length !== 1 ? 's' : ''}</span>
        </div>
      )}
      <div className="overflow-x-auto pb-2">
        <div className="flex gap-2 min-w-max">
          {MONTH_LABELS.map((label, i) => (
            <button key={i} onClick={() => setSelectedMonth(i)}
              className={`flex flex-col items-center px-3 py-2 rounded-2xl text-xs font-medium transition-all whitespace-nowrap ${selectedMonth === i ? 'bg-gradient-to-b from-rose-400 to-pink-500 text-white shadow-md scale-105' : 'bg-white text-gray-500 border border-gray-200 hover:border-rose-200'}`}>
              <span className="text-lg">{MONTH_EMOJIS[i]}</span>
              <span>{label}</span>
              {photos.filter(p => p.month === i).length > 0 && (
                <span className={`mt-0.5 text-[10px] font-bold ${selectedMonth === i ? 'text-pink-100' : 'text-rose-400'}`}>{photos.filter(p => p.month === i).length}f</span>
              )}
            </button>
          ))}
        </div>
      </div>
      <button onClick={() => (document.getElementById('photo-upload') as HTMLInputElement)?.click()} disabled={uploading}
        className="w-full py-3 rounded-2xl bg-gradient-to-r from-purple-400 to-pink-400 text-white font-semibold text-sm shadow-md flex items-center justify-center gap-2 disabled:opacity-60">
        <Camera className="h-4 w-4" /> {uploading ? 'Subiendo...' : `Agregar foto — ${MONTH_LABELS[selectedMonth]}`}
      </button>
      <input id="photo-upload" type="file" accept="image/*" onChange={handleUpload} className="hidden" />
      {monthPhotos.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
          <ImageIcon className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-400 font-medium">Sin fotos en {MONTH_LABELS[selectedMonth]}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {monthPhotos.map(photo => (
            <div key={photo.id} className="relative group rounded-2xl overflow-hidden shadow-sm border border-pink-100">
              <img src={photo.url} alt="" className="w-full h-44 object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <button onClick={() => removePhoto(photo.id, photo.url)} className="absolute top-2 right-2 p-1.5 bg-white/90 text-red-400 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow">
                <X className="h-3 w-3" />
              </button>
              <p className="absolute bottom-2 left-2 text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity">{photo.date}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── Blog Section ─────────────────────────────────────────────────────────────
const BlogSection = ({ userId, userEmail }: { userId: string; userEmail: string }) => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [form, setForm] = useState({ title: '', content: '', category: 'Consejos' });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [dbReady, setDbReady] = useState(true);

  const isAdmin = isAdminEmail(userEmail);

  useEffect(() => { loadPosts(); }, []);

  const loadPosts = async () => {
    const { data, error } = await supabase.from('blog_posts').select('*').order('created_at', { ascending: false });
    if (error && isTableMissing(error)) { setDbReady(false); return; }
    const existing = data ?? [];
    setPosts(existing);
    // Auto-seed articles for admin when blog is empty
    if (isAdmin && existing.length === 0) seedSamplePosts();
  };

  const seedSamplePosts = async () => {
    for (const post of SAMPLE_POSTS) {
      await supabase.from('blog_posts').insert({ ...post, user_id: userId });
    }
    const { data } = await supabase.from('blog_posts').select('*').order('created_at', { ascending: false });
    setPosts(data ?? []);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setImageFile(file); setImagePreview(URL.createObjectURL(file));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    let imageUrl = '';
    if (imageFile) {
      const fileName = `blog/${userId}/${Date.now()}-${imageFile.name}`;
      const { error: upErr } = await supabase.storage.from('blog-images').upload(fileName, imageFile);
      if (!upErr) { const { data: { publicUrl } } = supabase.storage.from('blog-images').getPublicUrl(fileName); imageUrl = publicUrl; }
    }
    const { data, error } = await supabase.from('blog_posts').insert({ ...form, user_id: userId, ...(imageUrl ? { image_url: imageUrl } : {}) }).select().single();
    if (!error && data) { setPosts(prev => [data, ...prev]); setShowForm(false); setForm({ title: '', content: '', category: 'Consejos' }); setImageFile(null); setImagePreview(''); }
    setSaving(false);
  };

  const removePost = async (post: BlogPost) => {
    if (!confirm('¿Eliminar este post?')) return;
    await supabase.from('blog_posts').delete().eq('id', post.id);
    setPosts(prev => prev.filter(p => p.id !== post.id));
  };

  const filtered = selectedCategory === 'Todos' ? posts : posts.filter(p => p.category === selectedCategory);

  if (!dbReady) return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-sm text-amber-800">
      <p className="font-bold mb-2">⚙️ Configuración pendiente</p>
      <p>Ejecuta la migración en Supabase → SQL Editor:</p>
      <p className="text-xs font-mono bg-amber-100 rounded p-2 mt-2">supabase/migrations/002_children_blog.sql</p>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-800">Datos y Blog</h2>
          <p className="text-xs text-gray-400">{posts.length} artículo{posts.length !== 1 ? 's' : ''}</p>
        </div>
        {isAdmin && (
          <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 bg-gradient-to-r from-purple-400 to-pink-400 text-white text-sm font-semibold px-4 py-2 rounded-xl shadow-md shadow-purple-200">
            <Plus className="h-4 w-4" /> Nuevo post
          </button>
        )}
      </div>

      {isAdmin && showForm && (
        <div className="bg-white rounded-3xl border border-purple-200 shadow-lg p-5">
          <h3 className="font-bold text-gray-800 mb-4">✍️ Nuevo artículo</h3>
          <form onSubmit={save} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-600 mb-1 block">Título</label>
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Título del artículo" required className="rounded-xl border-purple-200" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-600 mb-1 block">Categoría</label>
              <div className="flex flex-wrap gap-2">
                {BLOG_CATEGORIES.map(cat => (
                  <button key={cat} type="button" onClick={() => setForm(f => ({ ...f, category: cat }))}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${form.category === cat ? 'bg-purple-400 text-white' : 'bg-gray-100 text-gray-600 hover:bg-purple-50'}`}>
                    {cat}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-600 mb-1 block">Contenido</label>
              <textarea value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} placeholder="Escribe tu artículo..." required rows={6}
                className="w-full p-3 border border-purple-200 rounded-xl text-sm resize-none focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-600 mb-2 block">Imagen (opcional)</label>
              {imagePreview ? (
                <div className="relative">
                  <img src={imagePreview} alt="" className="w-full h-36 object-cover rounded-xl" />
                  <button type="button" onClick={() => { setImageFile(null); setImagePreview(''); }} className="absolute top-2 right-2 bg-white rounded-full p-1 shadow"><X className="h-3 w-3 text-red-400" /></button>
                </div>
              ) : (
                <button type="button" onClick={() => (document.getElementById('blog-img') as HTMLInputElement)?.click()}
                  className="w-full py-3 border-2 border-dashed border-purple-200 rounded-xl text-sm text-gray-500 hover:border-purple-400 flex items-center justify-center gap-2">
                  <Upload className="h-4 w-4" /> Subir imagen
                </button>
              )}
              <input id="blog-img" type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
            </div>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => { setShowForm(false); setImageFile(null); setImagePreview(''); }} className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-500">Cancelar</button>
              <button type="submit" disabled={saving} className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-purple-400 to-pink-400 text-white text-sm font-semibold disabled:opacity-60">
                {saving ? 'Publicando...' : 'Publicar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Category filter */}
      <div className="overflow-x-auto pb-1">
        <div className="flex gap-2 min-w-max">
          {['Todos', ...BLOG_CATEGORIES].map(cat => (
            <button key={cat} onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${selectedCategory === cat ? 'bg-gradient-to-r from-purple-400 to-pink-400 text-white shadow-sm' : 'bg-white text-gray-500 border border-gray-200 hover:border-purple-200'}`}>
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Posts */}
      {filtered.length === 0 ? (
        <div className="text-center py-14 bg-white rounded-3xl border border-purple-100">
          <div className="text-5xl mb-3">📝</div>
          <p className="text-gray-500 font-medium">No hay artículos aún</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(post => (
            <div key={post.id} className="bg-white rounded-3xl border border-pink-100 shadow-sm overflow-hidden">
              {post.image_url && <img src={post.image_url} alt="" className="w-full h-44 object-cover" />}
              <div className="p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${CAT_COLORS[post.category] ?? 'bg-gray-100 text-gray-600'}`}>{post.category}</span>
                  {isAdmin && (
                    <button onClick={() => removePost(post)} className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-50 rounded-lg transition-all">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <h3 className="font-bold text-gray-800 mb-3 leading-snug text-base">{post.title}</h3>
                <BlogContent content={post.content} expanded={expanded === post.id} />
                {post.content.length > 150 && (
                  <button onClick={() => setExpanded(expanded === post.id ? null : post.id)} className="mt-3 text-xs text-rose-400 font-semibold flex items-center gap-1 hover:text-rose-600 transition-colors">
                    {expanded === post.id ? 'Ver menos' : 'Leer más'} <ChevronDown className={`h-3 w-3 transition-transform ${expanded === post.id ? 'rotate-180' : ''}`} />
                  </button>
                )}
                <p className="text-xs text-gray-400 mt-3">{new Date(post.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function BabyChecklistApp() {
  const [user, setUser] = useState<User | null>(null);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [loading, setLoading] = useState(true);
  const [children, setChildren] = useState<Child[]>([]);
  const [activeChild, setActiveChild] = useState<Child | null>(null);
  const [showChildDropdown, setShowChildDropdown] = useState(false);

  useEffect(() => { trackEvent('session_start'); }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null); setLoading(false);
      if (session?.user) { loadChecklist(session.user.id); loadChildren(session.user.id); }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
      if (session?.user) { loadChecklist(session.user.id); loadChildren(session.user.id); }
    });
    return () => subscription.unsubscribe();
  }, []);

  const loadChildren = async (uid: string) => {
    const { data } = await supabase.from('children').select('*').eq('user_id', uid).order('created_at');
    if (data && data.length > 0) { setChildren(data); setActiveChild(data[0]); }
  };

  const loadChecklist = async (uid: string) => {
    const { data } = await supabase.from('checklist_items').select('*').eq('user_id', uid);
    if (data) {
      const checked: Record<string, boolean> = {};
      data.forEach((item: { item_name: string; is_checked: boolean }) => { if (item.is_checked) checked[item.item_name] = true; });
      setCheckedItems(checked);
    }
  };

  const handleCheck = async (item: string) => {
    const newValue = !checkedItems[item];
    setCheckedItems(prev => ({ ...prev, [item]: newValue }));
    trackEvent(newValue ? 'checklist_item_checked' : 'checklist_item_unchecked', { item });
    const { data: existing } = await supabase.from('checklist_items').select('*').eq('user_id', user!.id).eq('item_name', item);
    if (existing && existing.length > 0) await supabase.from('checklist_items').update({ is_checked: newValue }).eq('id', existing[0].id);
    else await supabase.from('checklist_items').insert({ user_id: user!.id, item_name: item, is_checked: newValue, ...(activeChild ? { child_id: activeChild.id } : {}) });
  };

  const allItems     = Object.values(CATEGORIES).flatMap(c => c.items);
  const checkedCount = allItems.filter(i => checkedItems[i]).length;
  const progressPct  = Math.round((checkedCount / allItems.length) * 100);

  const filteredCats = Object.entries(CATEGORIES).reduce<typeof CATEGORIES>((acc, [cat, val]) => {
    const items = val.items.filter(i => i.toLowerCase().includes(searchTerm.toLowerCase()));
    if (items.length > 0) acc[cat] = { ...val, items };
    return acc;
  }, {});

  if (loading) return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 to-purple-50 flex items-center justify-center">
      <div className="text-center"><div className="text-5xl mb-3 animate-bounce">👶</div><p className="text-rose-400 font-medium">Cargando...</p></div>
    </div>
  );

  if (!user) return <LoginPage onLogin={setUser} />;

  const tabs = [
    { key: 'home'      as Tab, icon: <Home      className="h-4 w-4" />, label: 'Inicio'   },
    { key: 'children'  as Tab, icon: <Baby      className="h-4 w-4" />, label: 'Mis Hijos' },
    { key: 'checklist' as Tab, icon: <ListChecks className="h-4 w-4" />, label: 'Lista'    },
    { key: 'gallery'   as Tab, icon: <ImageIcon className="h-4 w-4" />, label: 'Fotos'    },
    { key: 'blog'      as Tab, icon: <BookOpen  className="h-4 w-4" />, label: 'Blog'     },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-pink-50 to-purple-50" onClick={() => showChildDropdown && setShowChildDropdown(false)}>
      <AdBanner />

      {/* Header */}
      <div className="bg-white border-b border-pink-100 shadow-sm sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">👶</span>
            <div>
              <h1 className="text-base font-bold text-gray-800 leading-none">Baby Journey</h1>
              <p className="text-xs text-gray-400 truncate max-w-[140px]">{user.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAdminEmail(user.email) && (
              <a href="/admin/analytics" className="flex items-center gap-1 text-xs text-gray-500 hover:text-purple-500 bg-gray-50 px-3 py-2 rounded-xl border border-gray-200 hover:border-purple-200 transition-all" title="Panel de analytics">
                📊
              </a>
            )}
            {children.length > 0 && (
              <div className="relative" onClick={e => e.stopPropagation()}>
                <button onClick={() => setShowChildDropdown(v => !v)}
                  className="flex items-center gap-1.5 text-xs bg-rose-50 text-rose-500 border border-rose-200 px-3 py-1.5 rounded-full font-medium hover:bg-rose-100 transition-all">
                  {activeChild ? <>{activeChild.avatar_emoji} {activeChild.name}</> : '👶 Hijos'}
                  <ChevronDown className={`h-3 w-3 transition-transform ${showChildDropdown ? 'rotate-180' : ''}`} />
                </button>
                {showChildDropdown && (
                  <div className="absolute right-0 top-full mt-1.5 bg-white rounded-2xl shadow-xl border border-pink-100 z-50 min-w-[160px] overflow-hidden">
                    {children.map(child => (
                      <button key={child.id} onClick={() => { setActiveChild(child); setShowChildDropdown(false); }}
                        className={`w-full flex items-center gap-2 px-4 py-2.5 text-sm transition-colors ${activeChild?.id === child.id ? 'bg-rose-50 text-rose-600 font-semibold' : 'text-gray-700 hover:bg-pink-50'}`}>
                        <span className="text-base">{child.avatar_emoji}</span>
                        <span className="flex-1 text-left">{child.name}</span>
                        {activeChild?.id === child.id && <span className="text-rose-400 text-xs">✓</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <button onClick={async () => { trackEvent('logout'); await supabase.auth.signOut(); setUser(null); setCheckedItems({}); setChildren([]); setActiveChild(null); }}
              className="flex items-center gap-1 text-xs text-gray-500 hover:text-rose-400 bg-gray-50 px-3 py-2 rounded-xl border border-gray-200 hover:border-rose-200 transition-all">
              <LogOut className="h-3.5 w-3.5" /> Salir
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-5 space-y-5">

        {/* Progress bar — checklist only */}
        {activeTab === 'checklist' && (
          <div className="bg-white rounded-3xl shadow-sm border border-pink-100 p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                {progressPct === 100 ? <Trophy className="h-5 w-5 text-amber-400" /> : <Heart className="h-5 w-5 text-rose-400" />}
                <span className="font-bold text-gray-800">{progressPct === 100 ? '¡Lista completa! 🎉' : 'Tu progreso'}</span>
              </div>
              <span className="text-2xl font-bold text-rose-400">{progressPct}%</span>
            </div>
            <div className="h-3 bg-rose-100 rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-rose-400 to-pink-400 transition-all duration-500" style={{ width: `${progressPct}%` }} />
            </div>
            <p className="text-xs text-gray-400 mt-2">{checkedCount} de {allItems.length} artículos{activeChild ? ` · ${activeChild.name}` : ''}</p>
          </div>
        )}

        {/* Tabs */}
        <div className="bg-white rounded-2xl border border-pink-100 p-1 flex shadow-sm">
          {tabs.map(tab => (
            <button key={tab.key} onClick={() => { setActiveTab(tab.key); trackEvent('tab_view', { tab: tab.key }); }}
              className={`flex-1 flex items-center justify-center gap-1 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === tab.key ? 'bg-gradient-to-r from-rose-400 to-pink-500 text-white shadow-md' : 'text-gray-400 hover:text-rose-400'}`}>
              {tab.icon}
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab content */}
        {activeTab === 'home' && (
          <HomeSection user={user} children={children} checkedItems={checkedItems} onNavigate={setActiveTab} onActiveChildChange={setActiveChild} />
        )}

        {activeTab === 'children' && (
          <ChildrenSection userId={user.id} children={children} activeChild={activeChild}
            onActiveChildChange={setActiveChild} onChildrenChange={setChildren} onNavigate={setActiveTab} />
        )}

        {activeTab === 'checklist' && (
          <div className="space-y-4">
            {!activeChild && children.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-sm text-amber-700 flex items-center gap-2">
                <Baby className="h-4 w-4 flex-shrink-0" />
                <span>Selecciona un hijo en <button onClick={() => setActiveTab('children')} className="font-bold underline">Mis Hijos</button> para ver su lista.</span>
              </div>
            )}
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <input type="text" placeholder="Buscar artículos..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-white border border-pink-200 rounded-2xl text-sm focus:outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100" />
            </div>
            <div className="overflow-x-auto pb-1">
              <div className="flex gap-2 min-w-max">
                <button onClick={() => setActiveCategory('all')} className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${activeCategory === 'all' ? 'bg-gradient-to-r from-rose-400 to-pink-500 text-white' : 'bg-white text-gray-500 border border-gray-200 hover:border-rose-200'}`}>✨ Todo</button>
                {Object.entries(CATEGORIES).map(([cat, val]) => (
                  <button key={cat} onClick={() => setActiveCategory(cat)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${activeCategory === cat ? 'bg-gradient-to-r from-rose-400 to-pink-500 text-white' : 'bg-white text-gray-500 border border-gray-200 hover:border-rose-200'}`}>
                    {val.icon} {cat}
                  </button>
                ))}
              </div>
            </div>
            {Object.entries(filteredCats).map(([cat, val]) =>
              (activeCategory === 'all' || activeCategory === cat) ? (
                <div key={cat} className={`bg-gradient-to-br ${val.color} rounded-3xl border p-4`}>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xl">{val.icon}</span>
                    <h3 className="font-bold text-gray-700">{cat}</h3>
                    <span className="ml-auto text-xs text-gray-500 bg-white/60 px-2 py-0.5 rounded-full">{val.items.filter(i => checkedItems[i]).length}/{val.items.length}</span>
                  </div>
                  <div className="space-y-2">
                    {val.items.map(item => (
                      <label key={item} className={`flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition-all ${checkedItems[item] ? 'bg-white/40 opacity-60' : 'bg-white/70 hover:bg-white'}`}>
                        <Checkbox checked={checkedItems[item] || false} onCheckedChange={() => handleCheck(item)} className="border-rose-300 data-[state=checked]:bg-rose-400 data-[state=checked]:border-rose-400" />
                        <span className={`text-sm text-gray-700 ${checkedItems[item] ? 'line-through text-gray-400' : ''}`}>{item}</span>
                        {checkedItems[item] && <Sparkles className="h-3.5 w-3.5 text-amber-400 ml-auto flex-shrink-0" />}
                      </label>
                    ))}
                  </div>
                </div>
              ) : null
            )}
          </div>
        )}

        {activeTab === 'gallery'   && <PhotoGallery userId={user.id} activeChild={activeChild} />}
        {activeTab === 'blog'      && <BlogSection  userId={user.id} userEmail={user.email ?? ''} />}

        <div className="text-center py-4">
          <p className="text-xs text-gray-400 flex items-center justify-center gap-1">
            Hecho con <Heart className="h-3 w-3 text-rose-400 fill-rose-400" /> para mamás increíbles
          </p>
        </div>
      </div>
    </div>
  );
}
