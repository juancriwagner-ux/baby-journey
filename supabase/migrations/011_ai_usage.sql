-- ═══════════════════════════════════════════════════════════════════════════
-- Primerizos — 011: Uso de la IA
--
-- La lista personalizada cuesta dinero por llamada. Esta tabla es el
-- contador de cuota; sin ella, un solo usuario puede vaciar el presupuesto.
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.ai_usage (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id  UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  feature    TEXT NOT NULL DEFAULT 'checklist',
  input      JSONB NOT NULL DEFAULT '{}',
  tokens_in  INTEGER,
  tokens_out INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_family_month
  ON public.ai_usage(family_id, created_at DESC);

ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

-- El usuario puede ver su propio consumo; solo el servidor escribe.
DROP POLICY IF EXISTS ai_usage_read ON public.ai_usage;
CREATE POLICY ai_usage_read ON public.ai_usage
  FOR SELECT USING (public.is_family_member(family_id));

-- Cuántas veces usó la familia esta función en los últimos 30 días.
CREATE OR REPLACE FUNCTION public.ai_usage_count(p_family_id UUID, p_feature TEXT)
RETURNS INTEGER
LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT COUNT(*)::INTEGER
    FROM public.ai_usage
   WHERE family_id = p_family_id
     AND feature = p_feature
     AND created_at > NOW() - INTERVAL '30 days';
$$;
