'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Check, Copy, Loader2, LogOut, Plus, Trash2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createClient } from '@/lib/supabase/client';
import { createInvite, removeMember, revokeInvite, updateCountry } from '@/lib/actions/family';
import { deleteChild } from '@/lib/actions/children';
import { describeAge } from '@/lib/format';
import type { Child, FamilyInvite, MemberRole } from '@/lib/types/database';

const COUNTRIES = [
  { code: 'CL', name: 'Chile' },
  { code: 'AR', name: 'Argentina' },
  { code: 'MX', name: 'México' },
  { code: 'CO', name: 'Colombia' },
  { code: 'PE', name: 'Perú' },
  { code: 'UY', name: 'Uruguay' },
  { code: 'ES', name: 'España' },
];

interface Member {
  user_id: string;
  role: MemberRole;
  full_name: string | null;
  email: string | null;
}

export function SettingsPanels({
  childrenList, members, invites, currentUserId, isOwner, isPremium, countryCode,
}: {
  childrenList: Child[];
  members: Member[];
  invites: FamilyInvite[];
  currentUserId: string;
  isOwner: boolean;
  isPremium: boolean;
  countryCode: string;
}) {
  return (
    <div className="space-y-6">
      <ChildrenPanel childrenList={childrenList} isPremium={isPremium} />
      <PartnerPanel members={members} invites={invites} currentUserId={currentUserId} isOwner={isOwner} />
      <CountryPanel current={countryCode} />
      <SignOutPanel />
    </div>
  );
}

function ChildrenPanel({ childrenList, isPremium }: { childrenList: Child[]; isPremium: boolean }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">Tus peques</h2>
      <ul className="space-y-2">
        {childrenList.map((child) => (
          <li key={child.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-xl">
              {child.avatar_emoji}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{child.name}</p>
              <p className="text-xs text-muted-foreground">{describeAge(child.birth_date)}</p>
            </div>
            {childrenList.length > 1 && <DeleteChild id={child.id} name={child.name} />}
          </li>
        ))}
      </ul>

      {isPremium ? (
        <Button asChild variant="outline" className="h-11 w-full gap-2 rounded-xl">
          <Link href="/ajustes/nuevo-hijo"><Plus className="size-4" />Agregar otro hijo</Link>
        </Button>
      ) : (
        <p className="rounded-xl bg-muted px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          El plan gratis incluye un hijo.{' '}
          <Link href="/premium" className="font-semibold text-primary underline underline-offset-2">
            Con Premium
          </Link>{' '}
          puedes agregar los que quieras.
        </p>
      )}
    </section>
  );
}

function DeleteChild({ id, name }: { id: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  if (!confirming) {
    return (
      <button
        onClick={() => setConfirming(true)}
        aria-label={`Eliminar a ${name}`}
        className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
      >
        <Trash2 className="size-4" />
      </button>
    );
  }

  return (
    <div className="shrink-0 text-right">
      <p className="mb-1 text-[11px] text-muted-foreground">Se borra todo su historial</p>
      <button
        onClick={() => startTransition(async () => { await deleteChild(id); router.refresh(); })}
        disabled={pending}
        className="rounded-lg bg-destructive px-2 py-1 text-xs font-medium text-white"
      >
        {pending ? '…' : 'Eliminar'}
      </button>
      <button onClick={() => setConfirming(false)} className="ml-1 rounded-lg px-2 py-1 text-xs text-muted-foreground">
        No
      </button>
    </div>
  );
}

function PartnerPanel({
  members, invites, currentUserId, isOwner,
}: {
  members: Member[];
  invites: FamilyInvite[];
  currentUserId: string;
  isOwner: boolean;
}) {
  const [email, setEmail] = useState('');
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const shared = members.length >= 2;

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">Tu pareja</h2>

      <ul className="space-y-2">
        {members.map((m) => (
          <li key={m.user_id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/12 text-sm font-semibold text-primary">
              {(m.full_name ?? m.email ?? '?').charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {m.full_name ?? m.email}
                {m.user_id === currentUserId && <span className="text-muted-foreground"> · tú</span>}
              </p>
              <p className="text-xs text-muted-foreground">
                {m.role === 'owner' ? 'Creó la cuenta' : 'Pareja'}
              </p>
            </div>
            {isOwner && m.user_id !== currentUserId && (
              <button
                onClick={() => startTransition(async () => { await removeMember(m.user_id); router.refresh(); })}
                aria-label="Quitar acceso"
                className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </li>
        ))}
      </ul>

      {invites.length > 0 && (
        <ul className="space-y-2">
          {invites.map((inv) => (
            <li key={inv.id} className="flex items-center gap-3 rounded-2xl border border-dashed border-border p-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{inv.email}</p>
                <p className="text-xs text-muted-foreground">Invitación pendiente</p>
              </div>
              <button
                onClick={() => startTransition(async () => { await revokeInvite(inv.id); router.refresh(); })}
                className="shrink-0 text-xs text-muted-foreground underline underline-offset-2"
              >
                Anular
              </button>
            </li>
          ))}
        </ul>
      )}

      {isOwner && !shared && (
        <div className="space-y-2 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm leading-relaxed">
            Invita a tu pareja y los dos verán y anotarán lo mismo: la lista, los controles,
            las fotos.
          </p>
          <Input
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="su correo"
            className="h-11 rounded-xl"
          />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          <Button
            onClick={() =>
              startTransition(async () => {
                setError('');
                const result = await createInvite(email);
                if (result.ok) { setLink(result.url); router.refresh(); }
                else setError(result.error);
              })
            }
            disabled={pending || !email}
            className="h-11 w-full gap-2 rounded-xl"
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
            Crear invitación
          </Button>

          {link && (
            <div className="space-y-2 rounded-xl bg-muted p-3">
              <p className="text-xs text-muted-foreground">
                Copia este enlace y mándaselo. Vence en 14 días.
              </p>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={link}
                  aria-label="Enlace de invitación"
                  className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2 py-1.5 text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(link);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="shrink-0 rounded-lg"
                >
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function CountryPanel({ current }: { current: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">País</h2>
      <p className="text-xs text-muted-foreground">
        Define el calendario de vacunas y el precio de Premium.
      </p>
      <select
        value={current}
        disabled={pending}
        onChange={(e) =>
          startTransition(async () => { await updateCountry(e.target.value); router.refresh(); })
        }
        className="h-11 w-full rounded-xl border border-input bg-transparent px-3 text-sm"
      >
        {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
      </select>
    </section>
  );
}

function SignOutPanel() {
  const [pending, setPending] = useState(false);

  return (
    <Button
      variant="ghost"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await createClient().auth.signOut();
        window.location.assign('/');
      }}
      className="h-11 w-full gap-2 rounded-xl text-muted-foreground"
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
      Cerrar sesión
    </Button>
  );
}
