-- ═══════════════════════════════════════════════════════════════════════════
-- Primerizos — 008: Módulo de salud
-- Visitas al doctor · Peso y talla · Vacunas · Hitos del desarrollo
-- ═══════════════════════════════════════════════════════════════════════════

-- ─── Visitas al doctor ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.doctor_visits (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id    UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  child_id     UUID NOT NULL REFERENCES public.children(id) ON DELETE CASCADE,
  visit_date   DATE NOT NULL,
  visit_type   TEXT NOT NULL DEFAULT 'control'
               CHECK (visit_type IN ('control', 'enfermedad', 'urgencia', 'especialista', 'vacunas', 'otro')),
  doctor_name  TEXT,
  clinic       TEXT,
  reason       TEXT,
  diagnosis    TEXT,
  indications  TEXT,
  next_visit   DATE,
  notes        TEXT,
  attachments  JSONB NOT NULL DEFAULT '[]',   -- [{path, name, size}] en el bucket privado
  created_by   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_visits_child ON public.doctor_visits(child_id, visit_date DESC);

-- ─── Mediciones (peso, talla, perímetro craneal) ───────────────────────────
CREATE TABLE IF NOT EXISTS public.measurements (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id      UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  child_id       UUID NOT NULL REFERENCES public.children(id) ON DELETE CASCADE,
  measured_at    DATE NOT NULL,
  weight_kg      NUMERIC(5,3),
  height_cm      NUMERIC(5,2),
  head_cm        NUMERIC(5,2),
  visit_id       UUID REFERENCES public.doctor_visits(id) ON DELETE SET NULL,
  notes          TEXT,
  created_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT measurement_has_a_value CHECK (
    weight_kg IS NOT NULL OR height_cm IS NOT NULL OR head_cm IS NOT NULL
  ),
  CONSTRAINT measurement_sane_ranges CHECK (
    (weight_kg IS NULL OR weight_kg BETWEEN 0.3 AND 60) AND
    (height_cm IS NULL OR height_cm BETWEEN 20 AND 160) AND
    (head_cm   IS NULL OR head_cm   BETWEEN 20 AND 70)
  ),
  UNIQUE (child_id, measured_at)
);

CREATE INDEX IF NOT EXISTS idx_measurements_child ON public.measurements(child_id, measured_at);

-- ─── Vacunas aplicadas ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.vaccinations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id    UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  child_id     UUID NOT NULL REFERENCES public.children(id) ON DELETE CASCADE,
  schedule_id  UUID REFERENCES public.vaccine_schedule(id) ON DELETE SET NULL,
  vaccine      TEXT NOT NULL,
  dose_label   TEXT,
  applied_at   DATE,
  lot          TEXT,
  place        TEXT,
  notes        TEXT,
  created_by   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Una misma dosis del calendario no se registra dos veces para el mismo hijo
CREATE UNIQUE INDEX IF NOT EXISTS idx_vaccinations_unique_scheduled
  ON public.vaccinations(child_id, schedule_id) WHERE schedule_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_vaccinations_child ON public.vaccinations(child_id);

-- ─── Hitos alcanzados ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.milestones (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id    UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  child_id     UUID NOT NULL REFERENCES public.children(id) ON DELETE CASCADE,
  catalog_id   UUID REFERENCES public.milestones_catalog(id) ON DELETE SET NULL,
  name         TEXT NOT NULL,
  achieved_at  DATE NOT NULL,
  note         TEXT,
  photo_id     UUID REFERENCES public.photos(id) ON DELETE SET NULL,
  created_by   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_milestones_unique_catalog
  ON public.milestones(child_id, catalog_id) WHERE catalog_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_milestones_child ON public.milestones(child_id, achieved_at);

-- ─── updated_at automático en visitas ──────────────────────────────────────
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_doctor_visits_updated ON public.doctor_visits;
CREATE TRIGGER trg_doctor_visits_updated
  BEFORE UPDATE ON public.doctor_visits
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ═══════════════════════════════════════════════════════════════════════════
-- RLS — todo el módulo de salud se aísla por familia
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE public.doctor_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.measurements  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vaccinations  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones    ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS doctor_visits_family ON public.doctor_visits;
DROP POLICY IF EXISTS measurements_family  ON public.measurements;
DROP POLICY IF EXISTS vaccinations_family  ON public.vaccinations;
DROP POLICY IF EXISTS milestones_family    ON public.milestones;

CREATE POLICY doctor_visits_family ON public.doctor_visits
  FOR ALL USING (public.is_family_member(family_id)) WITH CHECK (public.is_family_member(family_id));
CREATE POLICY measurements_family ON public.measurements
  FOR ALL USING (public.is_family_member(family_id)) WITH CHECK (public.is_family_member(family_id));
CREATE POLICY vaccinations_family ON public.vaccinations
  FOR ALL USING (public.is_family_member(family_id)) WITH CHECK (public.is_family_member(family_id));
CREATE POLICY milestones_family ON public.milestones
  FOR ALL USING (public.is_family_member(family_id)) WITH CHECK (public.is_family_member(family_id));
