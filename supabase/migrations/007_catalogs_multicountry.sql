-- ═══════════════════════════════════════════════════════════════════════════
-- Primerizos — 007: Catálogos multi-país
--
-- Todo el contenido que varía por país vive en tablas, no en el código.
-- Agregar un país nuevo = insertar filas, no desplegar una versión.
--
-- ⚠️  CONTENIDO MÉDICO: los calendarios de vacunación son referenciales.
--     El de Chile sigue el PNI del MINSAL; el genérico sigue el esquema OMS.
--     Antes de lanzar en un país nuevo hay que validar sus filas con la
--     autoridad sanitaria local. La app siempre muestra el descargo de
--     responsabilidad junto al calendario.
-- ═══════════════════════════════════════════════════════════════════════════

-- ─── Países soportados ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.countries (
  code                 TEXT PRIMARY KEY,          -- ISO 3166-1 alpha-2
  name                 TEXT NOT NULL,
  currency             TEXT NOT NULL,
  price_monthly        INTEGER,                   -- en la unidad menor de la moneda
  price_yearly         INTEGER,
  vaccine_schedule_key TEXT NOT NULL DEFAULT 'generic',
  is_active            BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO public.countries (code, name, currency, price_monthly, price_yearly, vaccine_schedule_key) VALUES
  ('CL', 'Chile',     'CLP',  2990, 17900, 'CL'),
  ('AR', 'Argentina', 'ARS',  3500, 21000, 'generic'),
  ('MX', 'México',    'MXN',    59,   354, 'generic'),
  ('CO', 'Colombia',  'COP', 12900, 77400, 'generic'),
  ('PE', 'Perú',      'PEN',    12,    72, 'generic'),
  ('UY', 'Uruguay',   'UYU',   130,   780, 'generic'),
  ('ES', 'España',    'EUR',     3,    18, 'ES')
ON CONFLICT (code) DO UPDATE
  SET name = EXCLUDED.name, currency = EXCLUDED.currency;

-- ─── Catálogo de esenciales ────────────────────────────────────────────────
-- country_code NULL = aplica a todos los países.
CREATE TABLE IF NOT EXISTS public.essentials_catalog (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code TEXT REFERENCES public.countries(code) ON DELETE CASCADE,
  category     TEXT NOT NULL,
  name         TEXT NOT NULL,
  priority     TEXT NOT NULL DEFAULT 'recomendado'
               CHECK (priority IN ('esencial', 'recomendado', 'opcional')),
  phase        TEXT NOT NULL DEFAULT 'antes_de_nacer'
               CHECK (phase IN ('antes_de_nacer', 'primeros_meses', 'mas_adelante')),
  tip          TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  UNIQUE (country_code, category, name)
);

CREATE INDEX IF NOT EXISTS idx_essentials_country ON public.essentials_catalog(country_code);

INSERT INTO public.essentials_catalog (category, name, priority, phase, tip, sort_order) VALUES
  -- Alimentación
  ('Alimentación', 'Biberones y tetinas',        'esencial',    'antes_de_nacer', 'Parte con 2-3. Cada bebé acepta una tetina distinta y no sabrás cuál hasta probar.', 10),
  ('Alimentación', 'Cepillo para biberones',     'esencial',    'antes_de_nacer', NULL, 20),
  ('Alimentación', 'Extractor de leche',         'recomendado', 'primeros_meses', 'Espera a que llegue la lactancia. Muchas madres no lo necesitan.', 30),
  ('Alimentación', 'Protectores de lactancia',   'recomendado', 'antes_de_nacer', NULL, 40),
  ('Alimentación', 'Almohada de lactancia',      'recomendado', 'antes_de_nacer', 'Salva la espalda en las tomas nocturnas.', 50),
  ('Alimentación', 'Paños para eructos',         'esencial',    'antes_de_nacer', 'Compra más de los que crees necesitar. Nunca sobran.', 60),
  ('Alimentación', 'Baberos',                    'recomendado', 'primeros_meses', NULL, 70),
  ('Alimentación', 'Silla alta',                 'recomendado', 'mas_adelante',   'Recién desde los 6 meses, con la alimentación sólida.', 80),
  ('Alimentación', 'Cucharitas de silicona',     'recomendado', 'mas_adelante',   NULL, 90),
  ('Alimentación', 'Fórmula (si no lacta)',      'opcional',    'primeros_meses', 'Consulta la marca con tu pediatra antes de comprar en cantidad.', 100),

  -- Pañales y cambio
  ('Pañales y cambio', 'Pañales recién nacido y talla 1', 'esencial',    'antes_de_nacer', 'No acumules talla RN: muchos bebés la saltan en 2 semanas.', 10),
  ('Pañales y cambio', 'Toallitas húmedas',               'esencial',    'antes_de_nacer', NULL, 20),
  ('Pañales y cambio', 'Crema para rozaduras',            'esencial',    'antes_de_nacer', NULL, 30),
  ('Pañales y cambio', 'Mudador',                         'recomendado', 'antes_de_nacer', NULL, 40),
  ('Pañales y cambio', 'Bolso pañalero',                  'esencial',    'antes_de_nacer', NULL, 50),
  ('Pañales y cambio', 'Basurero para pañales',           'opcional',    'antes_de_nacer', NULL, 60),
  ('Pañales y cambio', 'Mudador portátil',                'recomendado', 'antes_de_nacer', NULL, 70),

  -- Ropa
  ('Ropa', 'Bodys (6-8 unidades)',        'esencial',    'antes_de_nacer', 'Prefiere los cruzados: no hay que pasarlos por la cabeza.', 10),
  ('Ropa', 'Pijamas y enteritos (6-8)',   'esencial',    'antes_de_nacer', NULL, 20),
  ('Ropa', 'Calcetines y botitas',        'esencial',    'antes_de_nacer', NULL, 30),
  ('Ropa', 'Gorros',                      'esencial',    'antes_de_nacer', NULL, 40),
  ('Ropa', 'Manoplas',                    'recomendado', 'antes_de_nacer', 'Evitan que se rasguñe la cara las primeras semanas.', 50),
  ('Ropa', 'Ropa de abrigo',              'esencial',    'antes_de_nacer', NULL, 60),
  ('Ropa', 'Detergente suave para bebé',  'esencial',    'antes_de_nacer', NULL, 70),

  -- Sueño
  ('Sueño', 'Cuna o moisés',              'esencial',    'antes_de_nacer', NULL, 10),
  ('Sueño', 'Colchón firme',              'esencial',    'antes_de_nacer', 'Firme y a la medida exacta de la cuna. Es una medida de seguridad, no de comodidad.', 20),
  ('Sueño', 'Protector de colchón',       'esencial',    'antes_de_nacer', NULL, 30),
  ('Sueño', 'Sábanas ajustables (2-3)',   'esencial',    'antes_de_nacer', NULL, 40),
  ('Sueño', 'Saco de dormir / swaddle',   'recomendado', 'antes_de_nacer', 'Más seguro que las mantas sueltas en la cuna.', 50),
  ('Sueño', 'Monitor de bebé',            'recomendado', 'antes_de_nacer', NULL, 60),
  ('Sueño', 'Máquina de ruido blanco',    'opcional',    'antes_de_nacer', NULL, 70),
  ('Sueño', 'Chupetes',                   'recomendado', 'primeros_meses', NULL, 80),

  -- Baño y cuidado
  ('Baño y cuidado', 'Bañera para bebé',        'esencial',    'antes_de_nacer', NULL, 10),
  ('Baño y cuidado', 'Jabón y shampoo suave',   'esencial',    'antes_de_nacer', NULL, 20),
  ('Baño y cuidado', 'Toallas con capucha',     'esencial',    'antes_de_nacer', NULL, 30),
  ('Baño y cuidado', 'Crema hidratante',        'recomendado', 'antes_de_nacer', NULL, 40),
  ('Baño y cuidado', 'Cortaúñas de bebé',       'esencial',    'antes_de_nacer', NULL, 50),
  ('Baño y cuidado', 'Cepillo y peine suave',   'recomendado', 'antes_de_nacer', NULL, 60),
  ('Baño y cuidado', 'Termómetro digital',      'esencial',    'antes_de_nacer', 'El rectal o de axila es el más confiable en menores de 3 meses.', 70),
  ('Baño y cuidado', 'Aspirador nasal',         'esencial',    'antes_de_nacer', NULL, 80),

  -- Salud y seguridad
  ('Salud y seguridad', 'Botiquín de primeros auxilios',   'esencial',    'antes_de_nacer', NULL, 10),
  ('Salud y seguridad', 'Silla de auto',                   'esencial',    'antes_de_nacer', 'Obligatoria por ley para salir de la clínica. Instálala y practica antes del parto.', 20),
  ('Salud y seguridad', 'Coche',                           'esencial',    'antes_de_nacer', NULL, 30),
  ('Salud y seguridad', 'Portabebés o fular',              'recomendado', 'antes_de_nacer', NULL, 40),
  ('Salud y seguridad', 'Tapas para enchufes',             'recomendado', 'mas_adelante',   'Recién cuando empiece a gatear, cerca de los 7 meses.', 50),
  ('Salud y seguridad', 'Seguros para muebles y cajones',  'recomendado', 'mas_adelante',   NULL, 60),
  ('Salud y seguridad', 'Reja de seguridad',               'recomendado', 'mas_adelante',   NULL, 70),

  -- Juego y desarrollo
  ('Juego y desarrollo', 'Gimnasio de actividades', 'recomendado', 'primeros_meses', NULL, 10),
  ('Juego y desarrollo', 'Libros de tela',          'recomendado', 'primeros_meses', NULL, 20),
  ('Juego y desarrollo', 'Móvil para cuna',         'opcional',    'antes_de_nacer', NULL, 30),
  ('Juego y desarrollo', 'Mordedores',              'recomendado', 'mas_adelante',   'Desde los 4 meses, cuando empieza la dentición.', 40),
  ('Juego y desarrollo', 'Hamaca o mecedora',       'opcional',    'primeros_meses', NULL, 50),

  -- Para la mamá (categoría nueva: es la más olvidada en toda lista de esenciales)
  ('Para la mamá', 'Toallas postparto',        'esencial',    'antes_de_nacer', NULL, 10),
  ('Para la mamá', 'Sostenes de lactancia',    'esencial',    'antes_de_nacer', NULL, 20),
  ('Para la mamá', 'Faja postparto',           'opcional',    'antes_de_nacer', NULL, 30),
  ('Para la mamá', 'Crema para pezones',       'esencial',    'antes_de_nacer', 'La lanolina pura es la que más alivia las primeras semanas.', 40),
  ('Para la mamá', 'Bolso para la clínica',    'esencial',    'antes_de_nacer', 'Déjalo listo a las 34 semanas.', 50)
ON CONFLICT (country_code, category, name) DO NOTHING;

-- ─── Calendario de vacunación ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.vaccine_schedule (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_key TEXT NOT NULL,             -- 'CL', 'ES', 'generic'
  age_months   INTEGER NOT NULL,          -- 0 = al nacer
  vaccine      TEXT NOT NULL,
  dose_label   TEXT,
  protects     TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  UNIQUE (schedule_key, age_months, vaccine, dose_label)
);

CREATE INDEX IF NOT EXISTS idx_vaccine_schedule_key ON public.vaccine_schedule(schedule_key, age_months);

-- Chile — Programa Nacional de Inmunizaciones (MINSAL)
INSERT INTO public.vaccine_schedule (schedule_key, age_months, vaccine, dose_label, protects, sort_order) VALUES
  ('CL',  0, 'BCG',                        'Única',      'Tuberculosis',                                       10),
  ('CL',  2, 'Hexavalente',                '1ª dosis',   'Difteria, tétanos, tos convulsiva, polio, Hib, hepatitis B', 20),
  ('CL',  2, 'Neumocócica conjugada',      '1ª dosis',   'Neumonía y meningitis por neumococo',                30),
  ('CL',  2, 'Rotavirus',                  '1ª dosis',   'Diarrea grave por rotavirus',                        40),
  ('CL',  4, 'Hexavalente',                '2ª dosis',   'Difteria, tétanos, tos convulsiva, polio, Hib, hepatitis B', 50),
  ('CL',  4, 'Neumocócica conjugada',      '2ª dosis',   'Neumonía y meningitis por neumococo',                60),
  ('CL',  4, 'Rotavirus',                  '2ª dosis',   'Diarrea grave por rotavirus',                        70),
  ('CL',  6, 'Hexavalente',                '3ª dosis',   'Difteria, tétanos, tos convulsiva, polio, Hib, hepatitis B', 80),
  ('CL',  6, 'Influenza',                  'Anual',      'Gripe estacional',                                   90),
  ('CL', 12, 'Tres vírica (SRP)',          '1ª dosis',   'Sarampión, rubéola y paperas',                      100),
  ('CL', 12, 'Neumocócica conjugada',      'Refuerzo',   'Neumonía y meningitis por neumococo',               110),
  ('CL', 12, 'Meningocócica ACWY',         'Única',      'Meningitis meningocócica',                          120),
  ('CL', 18, 'Hexavalente',                'Refuerzo',   'Difteria, tétanos, tos convulsiva, polio, Hib',     130),
  ('CL', 18, 'Hepatitis A',                'Única',      'Hepatitis A',                                       140),
  ('CL', 36, 'Tres vírica (SRP)',          '2ª dosis',   'Sarampión, rubéola y paperas',                      150)
ON CONFLICT DO NOTHING;

-- España — calendario común AEP / Consejo Interterritorial
INSERT INTO public.vaccine_schedule (schedule_key, age_months, vaccine, dose_label, protects, sort_order) VALUES
  ('ES',  0, 'Hepatitis B',                'Al nacer',   'Hepatitis B',                                        10),
  ('ES',  2, 'Hexavalente',                '1ª dosis',   'Difteria, tétanos, tos ferina, polio, Hib, hepatitis B', 20),
  ('ES',  2, 'Neumocócica conjugada',      '1ª dosis',   'Enfermedad neumocócica',                             30),
  ('ES',  2, 'Meningocócica B',            '1ª dosis',   'Meningitis B',                                       40),
  ('ES',  2, 'Rotavirus',                  '1ª dosis',   'Diarrea grave por rotavirus',                        50),
  ('ES',  4, 'Hexavalente',                '2ª dosis',   'Difteria, tétanos, tos ferina, polio, Hib, hepatitis B', 60),
  ('ES',  4, 'Neumocócica conjugada',      '2ª dosis',   'Enfermedad neumocócica',                             70),
  ('ES',  4, 'Meningocócica B',            '2ª dosis',   'Meningitis B',                                       80),
  ('ES', 11, 'Hexavalente',                '3ª dosis',   'Difteria, tétanos, tos ferina, polio, Hib, hepatitis B', 90),
  ('ES', 11, 'Neumocócica conjugada',      '3ª dosis',   'Enfermedad neumocócica',                            100),
  ('ES', 12, 'Triple vírica',              '1ª dosis',   'Sarampión, rubéola y paperas',                      110),
  ('ES', 12, 'Meningocócica C / ACWY',     'Refuerzo',   'Meningitis meningocócica',                          120),
  ('ES', 15, 'Varicela',                   '1ª dosis',   'Varicela',                                          130),
  ('ES', 15, 'Meningocócica B',            'Refuerzo',   'Meningitis B',                                      140),
  ('ES', 36, 'Triple vírica',              '2ª dosis',   'Sarampión, rubéola y paperas',                      150),
  ('ES', 36, 'Varicela',                   '2ª dosis',   'Varicela',                                          160)
ON CONFLICT DO NOTHING;

-- Genérico (esquema OMS, base para el resto de LatAm)
INSERT INTO public.vaccine_schedule (schedule_key, age_months, vaccine, dose_label, protects, sort_order) VALUES
  ('generic',  0, 'BCG',                   'Única',      'Tuberculosis',                                       10),
  ('generic',  0, 'Hepatitis B',           'Al nacer',   'Hepatitis B',                                        20),
  ('generic',  2, 'Pentavalente',          '1ª dosis',   'Difteria, tétanos, tos convulsiva, hepatitis B, Hib', 30),
  ('generic',  2, 'Polio',                 '1ª dosis',   'Poliomielitis',                                      40),
  ('generic',  2, 'Neumocócica conjugada', '1ª dosis',   'Enfermedad neumocócica',                             50),
  ('generic',  2, 'Rotavirus',             '1ª dosis',   'Diarrea grave por rotavirus',                        60),
  ('generic',  4, 'Pentavalente',          '2ª dosis',   'Difteria, tétanos, tos convulsiva, hepatitis B, Hib', 70),
  ('generic',  4, 'Polio',                 '2ª dosis',   'Poliomielitis',                                      80),
  ('generic',  4, 'Neumocócica conjugada', '2ª dosis',   'Enfermedad neumocócica',                             90),
  ('generic',  4, 'Rotavirus',             '2ª dosis',   'Diarrea grave por rotavirus',                       100),
  ('generic',  6, 'Pentavalente',          '3ª dosis',   'Difteria, tétanos, tos convulsiva, hepatitis B, Hib', 110),
  ('generic',  6, 'Polio',                 '3ª dosis',   'Poliomielitis',                                     120),
  ('generic',  6, 'Influenza',             'Anual',      'Gripe estacional',                                  130),
  ('generic', 12, 'SRP',                   '1ª dosis',   'Sarampión, rubéola y paperas',                      140),
  ('generic', 12, 'Neumocócica conjugada', 'Refuerzo',   'Enfermedad neumocócica',                            150),
  ('generic', 18, 'Pentavalente / DTP',    'Refuerzo',   'Difteria, tétanos y tos convulsiva',                160),
  ('generic', 18, 'Polio',                 'Refuerzo',   'Poliomielitis',                                     170),
  ('generic', 48, 'SRP',                   '2ª dosis',   'Sarampión, rubéola y paperas',                      180)
ON CONFLICT DO NOTHING;

-- ─── Catálogo de hitos del desarrollo ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.milestones_catalog (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name           TEXT NOT NULL UNIQUE,
  area           TEXT NOT NULL,          -- motor, social, lenguaje, cognitivo
  typical_month  INTEGER NOT NULL,
  range_label    TEXT,
  emoji          TEXT,
  sort_order     INTEGER NOT NULL DEFAULT 0
);

INSERT INTO public.milestones_catalog (name, area, typical_month, range_label, emoji, sort_order) VALUES
  ('Primera sonrisa social',   'social',    2,  '6 a 8 semanas',   '😊',  10),
  ('Sostiene la cabeza',       'motor',     3,  '2 a 4 meses',     '🙆',  20),
  ('Se da vuelta',             'motor',     4,  '4 a 6 meses',     '🔄',  30),
  ('Toma objetos con la mano', 'motor',     5,  '4 a 6 meses',     '🤏',  40),
  ('Balbucea',                 'lenguaje',  6,  '4 a 7 meses',     '💬',  50),
  ('Se sienta sin apoyo',      'motor',     7,  '6 a 9 meses',     '🪑',  60),
  ('Primer diente',            'motor',     7,  '4 a 12 meses',    '🦷',  70),
  ('Gatea',                    'motor',     9,  '7 a 11 meses',    '🐛',  80),
  ('Dice mamá o papá',         'lenguaje',  10, '9 a 14 meses',    '🗣️', 90),
  ('Se para con apoyo',        'motor',     10, '8 a 12 meses',    '🧍', 100),
  ('Aplaude y saluda',         'social',    11, '9 a 12 meses',    '👏', 110),
  ('Primeros pasos',           'motor',     12, '10 a 15 meses',   '👣', 120),
  ('Primera palabra',          'lenguaje',  12, '10 a 16 meses',   '⭐', 130),
  ('Come solo con la mano',    'cognitivo', 12, '9 a 14 meses',    '🍓', 140)
ON CONFLICT (name) DO NOTHING;

-- ─── Los catálogos son de lectura pública ──────────────────────────────────
ALTER TABLE public.countries          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.essentials_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vaccine_schedule   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones_catalog ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS countries_read          ON public.countries;
DROP POLICY IF EXISTS essentials_catalog_read ON public.essentials_catalog;
DROP POLICY IF EXISTS vaccine_schedule_read   ON public.vaccine_schedule;
DROP POLICY IF EXISTS milestones_catalog_read ON public.milestones_catalog;
CREATE POLICY countries_read          ON public.countries          FOR SELECT USING (TRUE);
CREATE POLICY essentials_catalog_read ON public.essentials_catalog FOR SELECT USING (TRUE);
CREATE POLICY vaccine_schedule_read   ON public.vaccine_schedule   FOR SELECT USING (TRUE);
CREATE POLICY milestones_catalog_read ON public.milestones_catalog FOR SELECT USING (TRUE);
