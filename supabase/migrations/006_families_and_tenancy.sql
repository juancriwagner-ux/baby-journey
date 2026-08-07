-- ═══════════════════════════════════════════════════════════════════════════
-- Primerizos — 006: Familias, perfiles y multi-tenancy
--
-- Cambia el modelo de "todo cuelga de user_id" a "todo cuelga de family_id".
-- Esto es lo que permite que ambos padres vean y editen la misma información
-- sin duplicar datos. Es aditivo: las columnas user_id existentes se conservan.
-- ═══════════════════════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Perfiles ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id           UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email        TEXT,
  full_name    TEXT,
  avatar_url   TEXT,
  country_code TEXT NOT NULL DEFAULT 'CL',
  onboarded_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Familias (la unidad de tenencia de datos) ─────────────────────────────
CREATE TABLE IF NOT EXISTS public.families (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL DEFAULT 'Mi familia',
  owner_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  country_code TEXT NOT NULL DEFAULT 'CL',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.family_members (
  family_id  UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES auth.users(id)      ON DELETE CASCADE,
  role       TEXT NOT NULL DEFAULT 'partner' CHECK (role IN ('owner', 'partner')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (family_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_family_members_user ON public.family_members(user_id);

-- ─── Invitaciones a la pareja ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.family_invites (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id   UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  token       TEXT NOT NULL UNIQUE,
  invited_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at  TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  accepted_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_family_invites_token ON public.family_invites(token);

-- ═══════════════════════════════════════════════════════════════════════════
-- Helpers de RLS
--
-- SECURITY DEFINER es obligatorio: sin esto, la política de family_members se
-- consultaría a sí misma y Postgres aborta por recursión infinita.
-- ═══════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.is_family_member(p_family_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.family_members fm
    WHERE fm.family_id = p_family_id AND fm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.my_family_ids()
RETURNS SETOF UUID
LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT family_id FROM public.family_members WHERE user_id = auth.uid();
$$;

-- ═══════════════════════════════════════════════════════════════════════════
-- Alta automática: cada usuario nuevo obtiene perfil + familia propia
-- ═══════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_family_id UUID;
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'),
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  -- Solo crea familia si no viene entrando por invitación de pareja
  IF NOT EXISTS (SELECT 1 FROM public.family_members WHERE user_id = NEW.id) THEN
    INSERT INTO public.families (name, owner_id)
    VALUES ('Mi familia', NEW.id)
    RETURNING id INTO v_family_id;

    INSERT INTO public.family_members (family_id, user_id, role)
    VALUES (v_family_id, NEW.id, 'owner');
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ═══════════════════════════════════════════════════════════════════════════
-- Backfill: usuarios que ya existían antes de esta migración
-- ═══════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  u           RECORD;
  v_family_id UUID;
BEGIN
  FOR u IN SELECT id, email, raw_user_meta_data FROM auth.users LOOP
    INSERT INTO public.profiles (id, email, full_name)
    VALUES (u.id, u.email, u.raw_user_meta_data ->> 'full_name')
    ON CONFLICT (id) DO NOTHING;

    IF NOT EXISTS (SELECT 1 FROM public.family_members WHERE user_id = u.id) THEN
      INSERT INTO public.families (name, owner_id)
      VALUES ('Mi familia', u.id)
      RETURNING id INTO v_family_id;

      INSERT INTO public.family_members (family_id, user_id, role)
      VALUES (v_family_id, u.id, 'owner');
    END IF;
  END LOOP;
END $$;

-- ═══════════════════════════════════════════════════════════════════════════
-- Tablas existentes: agregar family_id y rellenarlo
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE public.children        ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;
ALTER TABLE public.photos          ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;
ALTER TABLE public.checklist_items ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;

-- Campos nuevos que necesita el módulo de fotos y álbum
ALTER TABLE public.children ADD COLUMN IF NOT EXISTS photo_url        TEXT;
ALTER TABLE public.children ADD COLUMN IF NOT EXISTS birth_weight_kg  NUMERIC(5,3);
ALTER TABLE public.children ADD COLUMN IF NOT EXISTS birth_height_cm  NUMERIC(5,2);

ALTER TABLE public.photos ADD COLUMN IF NOT EXISTS storage_path TEXT;
ALTER TABLE public.photos ADD COLUMN IF NOT EXISTS caption      TEXT;
ALTER TABLE public.photos ADD COLUMN IF NOT EXISTS taken_at     DATE;
ALTER TABLE public.photos ADD COLUMN IF NOT EXISTS created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.checklist_items ADD COLUMN IF NOT EXISTS category   TEXT;
ALTER TABLE public.checklist_items ADD COLUMN IF NOT EXISTS is_custom  BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.checklist_items ADD COLUMN IF NOT EXISTS notes      TEXT;

UPDATE public.children c
   SET family_id = fm.family_id
  FROM public.family_members fm
 WHERE fm.user_id = c.user_id AND c.family_id IS NULL;

UPDATE public.photos p
   SET family_id = fm.family_id
  FROM public.family_members fm
 WHERE fm.user_id = p.user_id AND p.family_id IS NULL;

UPDATE public.checklist_items ci
   SET family_id = fm.family_id
  FROM public.family_members fm
 WHERE fm.user_id = ci.user_id AND ci.family_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_children_family  ON public.children(family_id);
CREATE INDEX IF NOT EXISTS idx_photos_family    ON public.photos(family_id);
CREATE INDEX IF NOT EXISTS idx_photos_child     ON public.photos(child_id);
CREATE INDEX IF NOT EXISTS idx_checklist_family ON public.checklist_items(family_id);

-- Un ítem de la lista solo puede estar una vez por familia e hijo
CREATE UNIQUE INDEX IF NOT EXISTS idx_checklist_unique
  ON public.checklist_items(family_id, COALESCE(child_id, '00000000-0000-0000-0000-000000000000'::UUID), item_name);

-- ═══════════════════════════════════════════════════════════════════════════
-- RLS
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE public.profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.families        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_invites  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.children        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photos          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checklist_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_self ON public.profiles;
CREATE POLICY profiles_self ON public.profiles
  FOR ALL USING (id = auth.uid()) WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS families_member_read   ON public.families;
DROP POLICY IF EXISTS families_owner_write   ON public.families;
DROP POLICY IF EXISTS families_owner_insert  ON public.families;
CREATE POLICY families_member_read  ON public.families FOR SELECT USING (public.is_family_member(id));
CREATE POLICY families_owner_write  ON public.families FOR UPDATE USING (owner_id = auth.uid());
CREATE POLICY families_owner_insert ON public.families FOR INSERT WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS family_members_read   ON public.family_members;
DROP POLICY IF EXISTS family_members_manage ON public.family_members;
CREATE POLICY family_members_read ON public.family_members
  FOR SELECT USING (public.is_family_member(family_id));
-- Solo el dueño agrega o quita miembros; aceptar una invitación pasa por RPC.
CREATE POLICY family_members_manage ON public.family_members
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.families f WHERE f.id = family_id AND f.owner_id = auth.uid())
  );

DROP POLICY IF EXISTS family_invites_manage ON public.family_invites;
CREATE POLICY family_invites_manage ON public.family_invites
  FOR ALL USING (public.is_family_member(family_id))
  WITH CHECK (public.is_family_member(family_id));

DROP POLICY IF EXISTS children_family        ON public.children;
DROP POLICY IF EXISTS photos_family          ON public.photos;
DROP POLICY IF EXISTS checklist_items_family ON public.checklist_items;
CREATE POLICY children_family ON public.children
  FOR ALL USING (public.is_family_member(family_id)) WITH CHECK (public.is_family_member(family_id));
CREATE POLICY photos_family ON public.photos
  FOR ALL USING (public.is_family_member(family_id)) WITH CHECK (public.is_family_member(family_id));
CREATE POLICY checklist_items_family ON public.checklist_items
  FOR ALL USING (public.is_family_member(family_id)) WITH CHECK (public.is_family_member(family_id));

-- ═══════════════════════════════════════════════════════════════════════════
-- Aceptar invitación de pareja (RPC — evita exponer la tabla de miembros)
-- ═══════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.accept_family_invite(p_token TEXT)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invite RECORD;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para aceptar la invitación';
  END IF;

  SELECT * INTO v_invite
    FROM public.family_invites
   WHERE token = p_token AND accepted_at IS NULL AND expires_at > NOW();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitación inválida o vencida';
  END IF;

  INSERT INTO public.family_members (family_id, user_id, role)
  VALUES (v_invite.family_id, auth.uid(), 'partner')
  ON CONFLICT (family_id, user_id) DO NOTHING;

  UPDATE public.family_invites SET accepted_at = NOW() WHERE id = v_invite.id;

  RETURN v_invite.family_id;
END;
$$;
