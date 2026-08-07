-- ═══════════════════════════════════════════════════════════════════════════
-- Primerizos — 009: Suscripciones y facturación
--
-- El modelo es agnóstico al proveedor. Mercado Pago es la primera
-- implementación; agregar Stripe (para España o EE.UU.) es insertar filas con
-- otro `provider`, sin tocar el esquema.
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id             UUID NOT NULL UNIQUE REFERENCES public.families(id) ON DELETE CASCADE,
  provider              TEXT NOT NULL DEFAULT 'mercadopago'
                        CHECK (provider IN ('mercadopago', 'stripe', 'manual')),
  provider_ref          TEXT,                       -- preapproval_id en Mercado Pago
  plan                  TEXT NOT NULL DEFAULT 'free'
                        CHECK (plan IN ('free', 'premium_monthly', 'premium_yearly')),
  status                TEXT NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active', 'pending', 'paused', 'cancelled', 'past_due')),
  currency              TEXT,
  amount                INTEGER,
  current_period_end    TIMESTAMPTZ,
  cancel_at_period_end  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_provider_ref ON public.subscriptions(provider_ref);

-- Bitácora de eventos del proveedor. Sirve para auditar cobros y depurar
-- webhooks; `event_id` único hace la entrega idempotente.
CREATE TABLE IF NOT EXISTS public.billing_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider    TEXT NOT NULL,
  event_id    TEXT NOT NULL,
  event_type  TEXT,
  family_id   UUID REFERENCES public.families(id) ON DELETE SET NULL,
  payload     JSONB NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, event_id)
);

DROP TRIGGER IF EXISTS trg_subscriptions_updated ON public.subscriptions;
CREATE TRIGGER trg_subscriptions_updated
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Toda familia arranca en el plan gratis
INSERT INTO public.subscriptions (family_id, plan, status, provider)
SELECT f.id, 'free', 'active', 'manual'
  FROM public.families f
 WHERE NOT EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.family_id = f.id);

CREATE OR REPLACE FUNCTION public.ensure_subscription()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.subscriptions (family_id, plan, status, provider)
  VALUES (NEW.id, 'free', 'active', 'manual')
  ON CONFLICT (family_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_family_subscription ON public.families;
CREATE TRIGGER trg_family_subscription
  AFTER INSERT ON public.families
  FOR EACH ROW EXECUTE FUNCTION public.ensure_subscription();

-- ─── Fuente de verdad del plan premium ─────────────────────────────────────
-- La usan las políticas de RLS y el servidor. El cliente nunca decide esto.
CREATE OR REPLACE FUNCTION public.family_is_premium(p_family_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.subscriptions s
     WHERE s.family_id = p_family_id
       AND s.plan IN ('premium_monthly', 'premium_yearly')
       AND s.status = 'active'
       AND (s.current_period_end IS NULL OR s.current_period_end > NOW())
  );
$$;

-- ─── Límite del plan gratis: un solo hijo ──────────────────────────────────
-- Se aplica en la base de datos, no en el frontend: es la única forma de que
-- no se pueda saltar llamando a la API directamente.
CREATE OR REPLACE FUNCTION public.enforce_child_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_count INTEGER;
BEGIN
  IF public.family_is_premium(NEW.family_id) THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO v_count FROM public.children WHERE family_id = NEW.family_id;

  IF v_count >= 1 THEN
    RAISE EXCEPTION 'FREE_PLAN_CHILD_LIMIT'
      USING HINT = 'El plan gratis permite un hijo. Hazte Premium para agregar más.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_child_limit ON public.children;
CREATE TRIGGER trg_child_limit
  BEFORE INSERT ON public.children
  FOR EACH ROW EXECUTE FUNCTION public.enforce_child_limit();

-- ═══════════════════════════════════════════════════════════════════════════
-- RLS — el usuario lee su suscripción, pero solo el servidor la escribe
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE public.subscriptions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS subscriptions_read ON public.subscriptions;
CREATE POLICY subscriptions_read ON public.subscriptions
  FOR SELECT USING (public.is_family_member(family_id));

-- Sin políticas de escritura a propósito: solo el service_role (webhooks) las
-- modifica. billing_events queda completamente cerrada al cliente.
