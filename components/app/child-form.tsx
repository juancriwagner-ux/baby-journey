'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createChild, updateChild } from '@/lib/actions/children';
import type { Child } from '@/lib/types/database';
import { cn } from '@/lib/utils';

const EMOJIS = ['👶', '🐣', '🌟', '🦁', '🐻', '🌸', '🦋', '🌈', '⭐', '🍀', '🦄', '🐥'];

const GENDERS = [
  { value: 'female', label: 'Niña' },
  { value: 'male', label: 'Niño' },
  { value: 'other', label: 'Prefiero no decir' },
] as const;

export function ChildForm({
  child,
  redirectTo = '/inicio',
  submitLabel = 'Guardar',
}: {
  child?: Child;
  redirectTo?: string;
  submitLabel?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [emoji, setEmoji] = useState(child?.avatar_emoji ?? '👶');
  const [gender, setGender] = useState<string>(child?.gender ?? 'other');
  const [error, setError] = useState('');
  const [limitReached, setLimitReached] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.set('avatar_emoji', emoji);
    formData.set('gender', gender);
    setError('');
    setLimitReached(false);

    startTransition(async () => {
      const result = child ? await updateChild(child.id, formData) : await createChild(formData);
      if (result.ok) {
        router.push(redirectTo);
        router.refresh();
      } else {
        setError(result.error);
        setLimitReached(result.code === 'FREE_PLAN_CHILD_LIMIT');
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium">
          ¿Cómo se llama?
        </label>
        <Input
          id="name"
          name="name"
          defaultValue={child?.name}
          placeholder="Su nombre"
          required
          maxLength={60}
          className="h-12 rounded-xl text-base"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="birth_date" className="text-sm font-medium">
          Fecha de nacimiento
        </label>
        <Input
          id="birth_date"
          name="birth_date"
          type="date"
          defaultValue={child?.birth_date}
          required
          className="h-12 rounded-xl text-base"
        />
        <p className="text-xs text-muted-foreground">
          ¿Todavía viene en camino? Pon la fecha probable de parto y la ajustas después.
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Sexo</legend>
        <div className="flex flex-wrap gap-2">
          {GENDERS.map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => setGender(g.value)}
              aria-pressed={gender === g.value}
              className={cn(
                'rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                gender === g.value
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground hover:border-foreground/25',
              )}
            >
              {g.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Lo usamos solo para elegir la curva de percentiles correcta de la OMS.
        </p>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Elige su ícono</legend>
        <div className="flex flex-wrap gap-2">
          {EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setEmoji(e)}
              aria-label={`Ícono ${e}`}
              aria-pressed={emoji === e}
              className={cn(
                'flex size-11 items-center justify-center rounded-xl border text-xl transition-colors',
                emoji === e ? 'border-primary bg-primary/10' : 'border-border hover:border-foreground/25',
              )}
            >
              {e}
            </button>
          ))}
        </div>
      </fieldset>

      <details className="rounded-xl border border-border p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Medidas al nacer <span className="font-normal text-muted-foreground">(opcional)</span>
        </summary>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="birth_weight_kg" className="text-xs text-muted-foreground">Peso (kg)</label>
            <Input
              id="birth_weight_kg" name="birth_weight_kg" type="number" step="0.01" min="0.3" max="8"
              defaultValue={child?.birth_weight_kg ?? ''} placeholder="3.40" className="h-11 rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="birth_height_cm" className="text-xs text-muted-foreground">Talla (cm)</label>
            <Input
              id="birth_height_cm" name="birth_height_cm" type="number" step="0.1" min="20" max="70"
              defaultValue={child?.birth_height_cm ?? ''} placeholder="50.0" className="h-11 rounded-xl"
            />
          </div>
        </div>
      </details>

      {error && (
        <div role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
          {limitReached && (
            <Link href="/premium" className="mt-2 flex items-center gap-1.5 font-semibold underline underline-offset-2">
              <Sparkles className="size-4" />
              Ver Premium
            </Link>
          )}
        </div>
      )}

      <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl text-base">
        {pending && <Loader2 className="mr-2 size-5 animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  );
}
