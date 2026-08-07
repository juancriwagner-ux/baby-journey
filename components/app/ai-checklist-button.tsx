'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface AiList {
  resumen: string;
  categorias: Array<{
    nombre: string;
    items: Array<{ nombre: string; prioridad: string; cantidad: string; porque: string }>;
  }>;
  puedes_saltarte: Array<{ nombre: string; porque: string }>;
}

const BUDGETS = [
  { value: 'ajustado', label: 'Ajustado' },
  { value: 'medio', label: 'Moderado' },
  { value: 'holgado', label: 'Holgado' },
] as const;

const SEASONS = [
  { value: 'verano', label: 'Verano' },
  { value: 'otoño', label: 'Otoño' },
  { value: 'invierno', label: 'Invierno' },
  { value: 'primavera', label: 'Primavera' },
] as const;

const HOUSINGS = [
  { value: 'departamento_pequeno', label: 'Depto. pequeño' },
  { value: 'departamento', label: 'Departamento' },
  { value: 'casa', label: 'Casa' },
] as const;

const PRIORITY_STYLE: Record<string, string> = {
  esencial: 'bg-primary/12 text-primary',
  recomendado: 'bg-muted text-muted-foreground',
  opcional: 'bg-transparent text-muted-foreground/70',
};

export function AiChecklistButton({ isPremium }: { isPremium: boolean }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AiList | null>(null);
  const [error, setError] = useState('');
  const [quotaHit, setQuotaHit] = useState(false);

  const [budget, setBudget] = useState<string>('medio');
  const [season, setSeason] = useState<string>('verano');
  const [housing, setHousing] = useState<string>('departamento');
  const [isFirstChild, setIsFirstChild] = useState(true);
  const [notes, setNotes] = useState('');

  async function generate() {
    setLoading(true);
    setError('');
    setQuotaHit(false);

    try {
      const res = await fetch('/api/ai/lista', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ budget, season, housing, isFirstChild, notes: notes || undefined }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? 'No pudimos generar la lista.');
        setQuotaHit(data.code === 'QUOTA_EXCEEDED');
        return;
      }
      setResult(data.list as AiList);
    } catch {
      setError('Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4 text-left transition-colors hover:border-primary/40"
      >
        <Sparkles className="size-5 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">Arma mi lista personalizada</span>
          <span className="block text-xs text-muted-foreground">
            Según tu presupuesto, tu espacio y la estación del año
          </span>
        </span>
      </button>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-primary/25 bg-primary/5 p-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 text-primary" />
          Tu lista personalizada
        </h2>
        <button
          onClick={() => { setOpen(false); setResult(null); setError(''); }}
          aria-label="Cerrar"
          className="rounded-lg p-1 text-muted-foreground hover:bg-background hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>

      {!result && (
        <div className="space-y-4">
          <Field label="Presupuesto">
            <Chips options={BUDGETS} value={budget} onChange={setBudget} />
          </Field>
          <Field label="¿En qué estación nace?">
            <Chips options={SEASONS} value={season} onChange={setSeason} />
          </Field>
          <Field label="¿Dónde viven?">
            <Chips options={HOUSINGS} value={housing} onChange={setHousing} />
          </Field>
          <Field label="¿Es tu primer hijo?">
            <Chips
              options={[{ value: 'si', label: 'Sí' }, { value: 'no', label: 'No' }]}
              value={isFirstChild ? 'si' : 'no'}
              onChange={(v) => setIsFirstChild(v === 'si')}
            />
          </Field>
          <Field label="¿Algo más que debamos saber? (opcional)">
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={400}
              placeholder="Ej: son mellizos, o nos regalaron la cuna"
              className="h-11 rounded-xl bg-background"
            />
          </Field>

          <Button onClick={generate} disabled={loading} className="h-12 w-full gap-2 rounded-xl">
            {loading ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-4" />}
            {loading ? 'Armando tu lista…' : 'Generar mi lista'}
          </Button>

          {!isPremium && (
            <p className="text-center text-xs text-muted-foreground">
              El plan gratis incluye una lista al mes.
            </p>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
          {quotaHit && !isPremium && (
            <Link href="/premium" className="mt-2 block font-semibold underline underline-offset-2">
              Ver Premium
            </Link>
          )}
        </div>
      )}

      {result && (
        <div className="space-y-5">
          <p className="rounded-xl bg-background px-4 py-3 text-sm leading-relaxed">{result.resumen}</p>

          {result.categorias.map((cat) => (
            <section key={cat.nombre} className="space-y-2">
              <h3 className="text-sm font-semibold">{cat.nombre}</h3>
              <ul className="space-y-2">
                {cat.items.map((item) => (
                  <li key={item.nombre} className="rounded-xl bg-background p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{item.nombre}</span>
                      <span className="tabular text-xs text-muted-foreground">{item.cantidad}</span>
                      <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-semibold', PRIORITY_STYLE[item.prioridad])}>
                        {item.prioridad}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.porque}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {result.puedes_saltarte.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Puedes saltarte esto</h3>
              <ul className="space-y-2">
                {result.puedes_saltarte.map((item) => (
                  <li key={item.nombre} className="rounded-xl bg-background p-3">
                    <span className="text-sm font-medium line-through decoration-muted-foreground/50">
                      {item.nombre}
                    </span>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.porque}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <Button variant="outline" onClick={() => setResult(null)} className="h-11 w-full rounded-xl">
            Armar otra
          </Button>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-medium text-muted-foreground">{label}</legend>
      {children}
    </fieldset>
  );
}

function Chips({
  options, value, onChange,
}: {
  options: ReadonlyArray<{ value: string; label: string }>;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn(
            'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
            value === o.value
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-background text-muted-foreground hover:border-foreground/25',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
