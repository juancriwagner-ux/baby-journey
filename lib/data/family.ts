import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { limitsFor, type PlanLimits } from '@/lib/plan';
import type { Child, Family, MemberRole, Profile, Subscription } from '@/lib/types/database';

export interface FamilyContext {
  userId: string;
  email: string | null;
  profile: Profile | null;
  family: Family;
  role: MemberRole;
  members: Array<{ user_id: string; role: MemberRole; full_name: string | null; email: string | null; avatar_url: string | null }>;
  subscription: Subscription | null;
  limits: PlanLimits;
  isPremium: boolean;
  children: Child[];
}

/**
 * Carga todo el contexto de la familia del usuario en una sola pasada.
 *
 * `cache()` de React memoiza por petición: aunque el layout y tres páginas
 * anidadas la llamen, la base de datos se consulta una sola vez.
 */
export const getFamilyContext = cache(async (): Promise<FamilyContext | null> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: membership } = await supabase
    .from('family_members')
    .select('family_id, role, families(*)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!membership?.families) return null;

  const family = membership.families as unknown as Family;

  const [profileRes, membersRes, subRes, childrenRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('family_members').select('user_id, role, profiles(full_name, email, avatar_url)').eq('family_id', family.id),
    supabase.from('subscriptions').select('*').eq('family_id', family.id).maybeSingle(),
    supabase.from('children').select('*').eq('family_id', family.id).order('birth_date', { ascending: true }),
  ]);

  const subscription = (subRes.data as Subscription | null) ?? null;
  const limits = limitsFor(subscription);

  type MemberRow = { user_id: string; role: MemberRole; profiles: { full_name: string | null; email: string | null; avatar_url: string | null } | null };

  return {
    userId: user.id,
    email: user.email ?? null,
    profile: (profileRes.data as Profile | null) ?? null,
    family,
    role: membership.role as MemberRole,
    members: ((membersRes.data as MemberRow[] | null) ?? []).map((m) => ({
      user_id: m.user_id,
      role: m.role,
      full_name: m.profiles?.full_name ?? null,
      email: m.profiles?.email ?? null,
      avatar_url: m.profiles?.avatar_url ?? null,
    })),
    subscription,
    limits,
    isPremium: limits.children === Infinity,
    children: (childrenRes.data as Child[] | null) ?? [],
  };
});

/**
 * El hijo que se está viendo. Sin parámetro devuelve el primero.
 * Verifica que el id pedido sea de la familia: nunca confíes en un id que
 * viene de la URL.
 */
export async function getActiveChild(ctx: FamilyContext, childId?: string): Promise<Child | null> {
  if (!ctx.children.length) return null;
  if (!childId) return ctx.children[0];
  return ctx.children.find((c) => c.id === childId) ?? ctx.children[0];
}
