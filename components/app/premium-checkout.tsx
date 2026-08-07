'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function PremiumCheckout({
  monthlyLabel, yearlyLabel, yearlyPerMonthLabel, savings, isOwner,
}: {
  monthlyLabel: string;
  yearlyLabel: string;
  yearlyPerMonthLabel: string;
  savings: number;
  isOwner: boolean;
}) {
  const [plan, setPlan] = useState<'premium_yearly' | 'premium_monthly'>('premium_yearly');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function checkout() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'No pudimos iniciar el pago.');
        return;
      }
      window.location.assign(data.redirectUrl);
    } catch {
      setError('Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  if (!isOwner) {
    return (
      <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
        Solo quien creó la cuenta puede contratar Premium. Cuando lo haga, tú también
        lo tendrás — el plan es de la familia, no de cada persona.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <PlanOption
          selected={plan === 'premium_yearly'}
          onSelect={() => setPlan('premium_yearly')}
          label="Anual"
          price={yearlyLabel}
          note={`${yearlyPerMonthLabel} al mes`}
          badge={`${savings}% menos`}
        />
        <PlanOption
          selected={plan === 'premium_monthly'}
          onSelect={() => setPlan('premium_monthly')}
          label="Mensual"
          price={monthlyLabel}
          note="al mes"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <Button onClick={checkout} disabled={loading} className="h-12 w-full rounded-xl text-base">
        {loading && <Loader2 className="mr-2 size-5 animate-spin" />}
        Hacerme Premium
      </Button>
    </div>
  );
}

function PlanOption({
  selected, onSelect, label, price, note, badge,
}: {
  selected: boolean;
  onSelect: () => void;
  label: string;
  price: string;
  note: string;
  badge?: string;
}) {
  return (
    <button
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'relative rounded-2xl border-2 p-4 text-left transition-colors',
        selected ? 'border-primary bg-primary/5' : 'border-border hover:border-foreground/25',
      )}
    >
      {badge && (
        <span className="absolute -top-2.5 right-3 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
          {badge}
        </span>
      )}
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="tabular mt-1 text-xl font-semibold">{price}</p>
      <p className="text-xs text-muted-foreground">{note}</p>
    </button>
  );
}
