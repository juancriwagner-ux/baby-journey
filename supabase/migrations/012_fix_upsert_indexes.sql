-- ═══════════════════════════════════════════════════════════════════════════
-- Primerizos — 012: Corrige índices que bloqueaban marcar vacunas e hitos
--
-- El `ON CONFLICT (columnas)` que genera `.upsert()` de Supabase solo puede
-- resolverse contra un índice único PLANO sobre esas mismas columnas.
-- `idx_vaccinations_unique_scheduled` e `idx_milestones_unique_catalog` se
-- crearon como índices PARCIALES (`WHERE ... IS NOT NULL`), así que Postgres
-- no podía usarlos para resolver el conflicto: cada upsert fallaba con
-- 42P10 ("no unique or exclusion constraint matching the ON CONFLICT
-- specification"), y la app tragaba el error en silencio.
--
-- La condición parcial nunca hizo falta: un índice único común ya trata cada
-- NULL como distinto entre sí, así que dos filas con schedule_id/catalog_id
-- en NULL jamás chocan, sin necesidad del WHERE.
-- ═══════════════════════════════════════════════════════════════════════════

DROP INDEX IF EXISTS public.idx_vaccinations_unique_scheduled;
CREATE UNIQUE INDEX IF NOT EXISTS idx_vaccinations_unique_scheduled
  ON public.vaccinations(child_id, schedule_id);

DROP INDEX IF EXISTS public.idx_milestones_unique_catalog;
CREATE UNIQUE INDEX IF NOT EXISTS idx_milestones_unique_catalog
  ON public.milestones(child_id, catalog_id);
