import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { Sparkles } from 'lucide-react';
import { SettingsPanels } from '@/components/app/settings-panels';
import { getFamilyContext } from '@/lib/data/family';
import { createClient } from '@/lib/supabase/server';
import { formatDate } from '@/lib/format';
import type { FamilyInvite } from '@/lib/types/database';

export const metadata: Metadata = {
  title: 'Ajustes · Primerizos',
  robots: { index: false },
};

export default async function AjustesPage() {
  const ctx = await getFamilyContext();
  if (!ctx) redirect('/entrar');

  const supabase = await createClient();
  const { data } = await supabase
    .from('family_invites')
    .select('*')
    .eq('family_id', ctx.family.id)
    .is('accepted_at', null)
    .gt('expires_at', new Date().toISOString());

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Ajustes</h1>
        <p className="text-sm text-muted-foreground">{ctx.email}</p>
      </header>

      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">
              Plan {ctx.isPremium ? 'Premium' : 'gratis'}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {ctx.isPremium
                ? ctx.subscription?.current_period_end
                  ? `Se renueva el ${formatDate(ctx.subscription.current_period_end.slice(0, 10))}`
                  : 'Activo'
                : 'Un hijo · álbum con marca de agua'}
            </p>
          </div>
          {!ctx.isPremium && (
            <Link
              href="/premium"
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
            >
              <Sparkles className="size-3.5" />
              Mejorar
            </Link>
          )}
        </div>
      </section>

      <SettingsPanels
        childrenList={ctx.children}
        members={ctx.members}
        invites={(data as FamilyInvite[] | null) ?? []}
        currentUserId={ctx.userId}
        isOwner={ctx.role === 'owner'}
        isPremium={ctx.isPremium}
        countryCode={ctx.family.country_code}
      />
    </div>
  );
}
