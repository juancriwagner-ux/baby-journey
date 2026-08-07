import Anthropic from '@anthropic-ai/sdk';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getFamilyContext } from '@/lib/data/family';
import { createAdminClient, createClient } from '@/lib/supabase/server';

export const maxDuration = 60;

const requestSchema = z.object({
  budget: z.enum(['ajustado', 'medio', 'holgado']),
  season: z.enum(['verano', 'otoño', 'invierno', 'primavera']),
  housing: z.enum(['departamento_pequeno', 'departamento', 'casa']),
  isFirstChild: z.boolean(),
  notes: z.string().trim().max(400).optional(),
});

/**
 * Esquema de la respuesta del modelo.
 *
 * Se lo pasamos a la API como `output_config.format`, así el modelo no puede
 * devolver otra forma. Sin esto habría que parsear texto libre y reintentar
 * cuando falla, que es exactamente el problema que las salidas estructuradas
 * resuelven.
 */
const OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    resumen: {
      type: 'string',
      description: 'Dos frases explicando el criterio con el que se armó la lista.',
    },
    categorias: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          nombre: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                nombre: { type: 'string' },
                prioridad: { type: 'string', enum: ['esencial', 'recomendado', 'opcional'] },
                cantidad: { type: 'string', description: 'Cuántos comprar, ej. "6 a 8"' },
                porque: { type: 'string', description: 'Una frase: por qué este ítem para esta familia.' },
              },
              required: ['nombre', 'prioridad', 'cantidad', 'porque'],
              additionalProperties: false,
            },
          },
        },
        required: ['nombre', 'items'],
        additionalProperties: false,
      },
    },
    puedes_saltarte: {
      type: 'array',
      description: 'Cosas que suelen recomendarse pero que esta familia no necesita.',
      items: {
        type: 'object',
        properties: {
          nombre: { type: 'string' },
          porque: { type: 'string' },
        },
        required: ['nombre', 'porque'],
        additionalProperties: false,
      },
    },
  },
  required: ['resumen', 'categorias', 'puedes_saltarte'],
  additionalProperties: false,
} as const;

const SYSTEM = `Eres asesor de padres y madres primerizos en Latinoamérica y España.

Armas listas de compras para bebés, adaptadas al presupuesto, la estación del año, el tipo de vivienda y si es el primer hijo.

Cómo trabajas:
- Recomiendas cantidades concretas, no vaguedades. "6 a 8 bodys", no "varios bodys".
- Cada ítem lleva una razón de una frase, específica para esta familia. Si el presupuesto es ajustado, dices qué se puede postergar o conseguir usado.
- La sección "puedes_saltarte" es la más valiosa: nombra cosas que las listas comerciales empujan y que esta familia concreta no necesita, con el motivo.
- Escribes en español neutro, cálido y directo. Sin emojis. Sin relleno.
- No das consejo médico. Si algo roza salud (fórmula, medicamentos, posición para dormir), remites al pediatra en la razón del ítem.
- Entre 6 y 8 categorías, de 4 a 9 ítems cada una.`;

export async function POST(request: Request) {
  const ctx = await getFamilyContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Tu sesión expiró.' }, { status: 401 });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: 'La lista con IA no está configurada todavía.' },
      { status: 503 },
    );
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Faltan datos para armar la lista.' }, { status: 400 });
  }

  // La cuota se cuenta en la base de datos, no en el cliente.
  const supabase = await createClient();
  const { data: used } = await supabase.rpc('ai_usage_count', {
    p_family_id: ctx.family.id,
    p_feature: 'checklist',
  });

  const limit = ctx.limits.aiChecklistPerMonth;
  if ((used ?? 0) >= limit) {
    return NextResponse.json(
      {
        error: ctx.isPremium
          ? 'Llegaste al límite de listas de este mes.'
          : 'El plan gratis incluye una lista personalizada al mes. Hazte Premium para generar más.',
        code: 'QUOTA_EXCEEDED',
      },
      { status: 429 },
    );
  }

  const { budget, season, housing, isFirstChild, notes } = parsed.data;
  const child = ctx.children[0];

  const housingLabel = {
    departamento_pequeno: 'un departamento pequeño, con poco espacio de guardado',
    departamento: 'un departamento de tamaño normal',
    casa: 'una casa con espacio',
  }[housing];

  const budgetLabel = {
    ajustado: 'ajustado — cada compra cuenta y prefieren comprar usado o postergar lo que se pueda',
    medio: 'moderado — pueden comprar lo necesario sin lujos',
    holgado: 'holgado — pueden priorizar comodidad y calidad',
  }[budget];

  const anthropic = new Anthropic();

  try {
    const response = await anthropic.messages.create({
      model: 'claude-opus-5',
      max_tokens: 8000,
      // Tarea acotada con esquema fijo: `low` da un resultado igual de bueno
      // que `high` y cuesta una fracción. Es la palanca principal de costo.
      output_config: {
        effort: 'low',
        format: { type: 'json_schema', schema: OUTPUT_SCHEMA },
      },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: `Arma la lista de esenciales para esta familia:

- País: ${ctx.family.country_code}
- ${isFirstChild ? 'Es su primer hijo — no tienen nada todavía.' : 'Ya tuvieron hijos antes — probablemente conservan cuna, coche y ropa.'}
- Presupuesto: ${budgetLabel}
- Viven en ${housingLabel}
- El bebé nace o nació en ${season}
${child ? `- Fecha de nacimiento: ${child.birth_date}` : ''}
${notes ? `- Lo que ellos cuentan: ${notes}` : ''}`,
        },
      ],
    });

    if (response.stop_reason === 'refusal') {
      return NextResponse.json(
        { error: 'No pudimos generar esta lista. Prueba con otros datos.' },
        { status: 422 },
      );
    }

    const text = response.content.find((b) => b.type === 'text');
    if (!text || text.type !== 'text') {
      return NextResponse.json({ error: 'No pudimos generar la lista.' }, { status: 502 });
    }

    const list = JSON.parse(text.text);

    // El registro de consumo va con service_role: la tabla es de solo lectura
    // para el cliente, justamente para que nadie pueda borrar su cuota.
    try {
      createAdminClient()
        .from('ai_usage')
        .insert({
          family_id: ctx.family.id,
          user_id: ctx.userId,
          feature: 'checklist',
          input: parsed.data,
          tokens_in: response.usage.input_tokens,
          tokens_out: response.usage.output_tokens,
        })
        .then(() => {});
    } catch {
      // Si falla el registro no le arruinamos la lista al usuario; se pierde
      // una unidad de cuota, que es el lado correcto en el que fallar.
    }

    return NextResponse.json({
      list,
      remaining: Math.max(0, limit - (used ?? 0) - 1),
    });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return NextResponse.json(
        { error: 'Hay mucha demanda ahora mismo. Prueba en un minuto.' },
        { status: 429 },
      );
    }
    if (error instanceof Anthropic.APIError) {
      console.error('Anthropic API error', error.status, error.message);
      return NextResponse.json({ error: 'No pudimos generar la lista.' }, { status: 502 });
    }
    console.error('AI checklist error', error);
    return NextResponse.json({ error: 'No pudimos generar la lista.' }, { status: 500 });
  }
}
