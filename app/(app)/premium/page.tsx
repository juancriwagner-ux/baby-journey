import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { Check } from 'lucide-react';
import { PremiumCheckout } from '@/components/app/premium-checkout';
import { getFamilyContext } from '@/lib/data/family';
import { formatPrice, pricingFor, yearlySavingsPercent } from '@/lib/plan';
import { formatDate } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Premium · Primerizos',
  robots: { index: false },
};

const FREE = [
  'Un hijo',
  'Lista de esenciales completa',
  'Visitas, peso, talla, vacunas e hitos',
  'Las 13 fotos del álbum',
  'Álbum en PDF con marca de agua',
  'Una lista personalizada al mes',
];

const PREMIUM = [
  'Hijos ilimitados',
  'Álbum en PDF a 300 ppp, listo para imprenta',
  'Sin marca de agua',
  'Los cuatro diseños de álbum',
  'Listas personalizadas ilimitadas',
  'Cuenta compartida con tu pareja',
];

export default async function PremiumPage() {
  const ctx = await getFamilyContext();
  if (!ctx) redirect('/entrar');

  const country = ctx.family.country_code;
  const { monthly, yearly } = pricingFor(country);
  const savings = yearlySavingsPercent(country);

  if (ctx.isPremium) {
    return (
      <div className="mx-auto max-w-md space-y-5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Ya tienes Premium</h1>
        <p className="text-sm text-muted-foreground">
          Plan {ctx.subscription?.plan === 'premium_yearly' ? 'anual' : 'mensual'}.
          {ctx.subscription?.current_period_end &&
            ` Se renueva el ${formatDate(ctx.subscription.current_period_end.slice(0, 10))}.`}
        </p>
        <p className="rounded-2xl bg-accent px-4 py-3 text-sm text-accent-foreground">
          Gracias por apoyar Primerizos. Para cancelar, entra a tu cuenta de Mercado Pago
          y da de baja la suscripción — mantienes el acceso hasta el final del período pagado.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Primerizos Premium</h1>
        <p className="text-sm text-muted-foreground">
          El álbum listo para imprenta y todo lo demás sin límites.
        </p>
      </header>

      <PremiumCheckout
        monthlyLabel={formatPrice(monthly, country)}
        yearlyLabel={formatPrice(yearly, country)}
        yearlyPerMonthLabel={formatPrice(Math.round(yearly / 12), country)}
        savings={savings}
        isOwner={ctx.role === 'owner'}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <PlanCard title="Gratis" features={FREE} />
        <PlanCard title="Premium" features={PREMIUM} highlighted />
      </div>

      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        Pago seguro con Mercado Pago. Aceptamos débito, crédito y saldo en cuenta.
        Cancelas cuando quieras desde tu cuenta de Mercado Pago.
      </p>
    </div>
  );
}

function PlanCard({
  title, features, highlighted,
}: {
  title: string;
  features: string[];
  highlighted?: boolean;
}) {
  return (
    <section
      className={`rounded-2xl border p-4 ${highlighted ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`}
    >
      <h2 className="text-sm font-semibold">{title}</h2>
      <ul className="mt-3 space-y-2">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-sm">
            <Check className={`mt-0.5 size-4 shrink-0 ${highlighted ? 'text-primary' : 'text-muted-foreground'}`} />
            {f}
          </li>
        ))}
      </ul>
    </section>
  );
}
