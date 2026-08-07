# Primerizos

Todo lo que necesita una familia primeriza en su primer año: la lista de esenciales,
el historial médico del bebé y el álbum de fotos mes a mes.

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind 4 · Supabase (Postgres + Auth +
Storage) · Mercado Pago · Anthropic · Vercel.

---

## Qué hace

| Módulo | Qué resuelve |
|---|---|
| **Lista de esenciales** | ~60 ítems en 8 categorías con prioridad, fase y consejo. Marcado con estado optimista, ítems propios y una versión personalizada con IA. |
| **Salud** | Visitas al pediatra, peso/talla con percentiles OMS reales, calendario de vacunas por país e hitos del desarrollo. |
| **Álbum** | 13 fotos (recién nacido + 12 meses) en almacenamiento privado. PDF A4 con sangrado listo para imprenta y collage cuadrado para redes. |
| **Familia** | Una cuenta compartida entre ambos padres. Todo cuelga de `family_id`, no de `user_id`. |
| **Premium** | Suscripción por Mercado Pago. Los límites se aplican en la base de datos, no en el frontend. |

---

## Decisiones que conviene conocer antes de tocar el código

**El inquilino es la familia, no el usuario.** Cada tabla lleva `family_id` y su política
de RLS pregunta `is_family_member(family_id)`. Por eso invitar a la pareja no duplica
datos ni requiere sincronización.

**Los límites del plan viven en Postgres.** El trigger `enforce_child_limit` y la función
`family_is_premium()` son la fuente de verdad. `lib/plan.ts` solo describe los límites
para pintar la interfaz; si alguien edita una variable en la consola del navegador, la
base de datos igual rechaza la operación.

**Stripe no opera en Chile.** Por eso la pasarela es Mercado Pago. `lib/payments/provider.ts`
define el contrato y `mercadopago.ts` lo implementa; agregar Stripe para España o EE.UU.
es escribir otro adaptador, no rehacer la app.

**El webhook nunca le cree al cuerpo del POST.** Verifica la firma HMAC, rechaza firmas
de más de 10 minutos y luego consulta el estado real a la API de Mercado Pago. Del cuerpo
solo se lee el id.

**Las fotos de menores están en un bucket privado.** Se sirven con URLs firmadas de una
hora. El bucket público original (`photos`) quedó marcado como heredado — ver
"Pendientes" abajo.

**Los percentiles usan las tablas LMS oficiales de la OMS**, no una aproximación.
`lib/growth/percentiles.test.ts` los verifica contra valores publicados; si esos tests
fallan, la tabla se corrompió.

**La paleta de gráficos está validada, no elegida a ojo.** Los pasos de `--chart-1` y
`--chart-2` pasaron las seis comprobaciones (luminosidad, croma, separación en daltonismo,
contraste) en claro y en oscuro. La banda de luminosidad del modo oscuro es 0.48–0.67,
más baja de lo que sugiere la intuición: no aclares los valores del modo claro.

---

## Puesta en marcha

### 1. Base de datos

En el panel de Supabase → **SQL Editor**, ejecuta en orden los archivos de
`supabase/migrations/`:

```
006_families_and_tenancy.sql    familias, perfiles, RLS, backfill de datos existentes
007_catalogs_multicountry.sql   países, esenciales, calendarios de vacunas, hitos
008_health.sql                  visitas, mediciones, vacunas aplicadas, hitos logrados
009_billing.sql                 suscripciones y límites del plan gratis
010_storage_privacy.sql         buckets privados y sus políticas
011_ai_usage.sql                cuota de la lista personalizada
```

Son idempotentes: se pueden volver a correr sin romper nada.

> Las migraciones 001–003 no están en el repo (se aplicaron a mano en su momento).
> La 006 asume que ya existen las tablas `children`, `photos`, `checklist_items` y
> `blog_posts`.

### 2. Google como método de acceso

Supabase → **Authentication → Providers → Google** → activar.
En Google Cloud Console, crear credenciales OAuth y añadir como URI de redirección:

```
https://<tu-proyecto>.supabase.co/auth/v1/callback
```

En Supabase → **Authentication → URL Configuration**, añadir a *Redirect URLs*:

```
https://primerizos.app/auth/callback
http://localhost:3000/auth/callback
```

### 3. Variables de entorno

Copia `.env.example` a `.env.local` y complétalo:

| Variable | De dónde sale | Sin ella |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API | La app no arranca |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API | La app no arranca |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API | Los webhooks de pago no pueden escribir |
| `NEXT_PUBLIC_SITE_URL` | Tu dominio | Los enlaces de invitación y de vuelta del pago salen mal |
| `MERCADOPAGO_ACCESS_TOKEN` | Mercado Pago → Credenciales | No se puede contratar Premium |
| `MERCADOPAGO_WEBHOOK_SECRET` | Mercado Pago → Webhooks | En producción el webhook rechaza todo |
| `ANTHROPIC_API_KEY` | console.anthropic.com | La lista personalizada devuelve 503 |
| `NEXT_PUBLIC_ADMIN_EMAILS` | Tus correos, separados por coma | Sin panel de administración |

`SUPABASE_SERVICE_ROLE_KEY` se salta RLS por completo: nunca la pongas en una variable
con prefijo `NEXT_PUBLIC_`.

### 4. Mercado Pago

1. Credenciales de producción en el panel de Mercado Pago.
2. Registrar el webhook apuntando a `https://primerizos.app/api/webhooks/mercadopago`,
   suscrito al tema **Suscripciones (preapproval)**.
3. Copiar la clave secreta del webhook a `MERCADOPAGO_WEBHOOK_SECRET`.

Los precios por país están en `lib/plan.ts` (`PRICING`) y en la tabla `countries`.

### 5. Local

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # percentiles OMS contra valores publicados
npm run lint
npm run build
```

---

## Despliegue

El proyecto está pensado para Vercel. Con el repo conectado:

1. Cargar las variables de entorno del punto 3 en **Settings → Environment Variables**.
2. Desplegar. `npm run build` es suficiente; no hay pasos extra.
3. Conectar el dominio en **Settings → Domains** y apuntar el DNS al registro que indique
   Vercel.
4. Después de conectar el dominio, actualizar `NEXT_PUBLIC_SITE_URL` y volver a desplegar
   — es la variable de la que dependen los enlaces de invitación y la URL de retorno del pago.

---

## Pendientes conocidos

Cosas reales que quedaron fuera y conviene resolver antes de hacer ruido:

- **Migrar las fotos antiguas.** Las fotos subidas antes de la migración 010 siguen en el
  bucket público `photos` y están marcadas con `is_legacy_public = true`. La app las lee
  bien, pero deberían moverse al bucket privado. Requiere un script que descargue, resuba
  y actualice `storage_path`.
- **Validar los calendarios de vacunación no chilenos.** Los de Chile y España siguen los
  esquemas oficiales; el resto de LatAm usa el genérico de la OMS. Antes de lanzar en un
  país nuevo hay que revisar sus filas en `vaccine_schedule` con la autoridad sanitaria local.
- **Perímetro craneal sin percentiles.** Se guarda el dato pero no hay curva: la tabla LMS
  que usamos no incluye `hcfa`. Hay que añadirla desde las tablas de la OMS.
- **Diseños de álbum.** El plan Premium promete cuatro (`clasico`, `minimal`, `pastel`,
  `polaroid`) y solo está implementado el clásico.
- **Recordatorios.** La app dice "te recordamos la foto de cada mes" pero todavía no hay
  notificaciones push ni correos.
- **Ads.** No hay ninguna integración publicitaria. Es deliberado: AdSense necesita tráfico
  real para aprobar el sitio, y los banners en una app recién lanzada dañan la retención.

---

## Cómo crece esto

El objetivo declarado es cantidad de usuarios, no ingresos. Los tres motores, en orden de
apalancamiento:

1. **SEO.** `/lista-esenciales-bebe` es la página pilar y se sirve estática con
   revalidación diaria: aguanta tráfico sin tocar la base de datos. Lleva JSON-LD de
   `HowTo` y `FAQPage`, que es lo que genera el resultado enriquecido. El blog alimenta
   consultas de cola larga.
2. **El collage.** Se genera en el navegador con canvas, así que no cuesta nada por uso, y
   lleva `primerizos.app` impreso. Compartir el primer año del bebé es lo que la gente
   quiere hacer de todas formas.
3. **La pareja.** Cada invitación aceptada es un usuario más sin costo de adquisición, y
   es la función que más se pide.

La monetización viene después: Premium ya está construido y los ads entran cuando haya
tráfico que los justifique.
