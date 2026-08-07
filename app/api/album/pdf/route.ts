import { NextResponse } from 'next/server';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { getFamilyContext } from '@/lib/data/family';
import { createClient } from '@/lib/supabase/server';
import { monthLabel } from '@/lib/format';
import type { Photo } from '@/lib/types/database';

export const maxDuration = 60;

// A4 en puntos, más 3 mm de sangrado por lado — lo que pide cualquier imprenta.
const MM = 2.8346;
const BLEED = 3 * MM;
const PAGE_W = 210 * MM + BLEED * 2;
const PAGE_H = 297 * MM + BLEED * 2;

const CREAM = rgb(0.992, 0.984, 0.969);
const INK = rgb(0.227, 0.184, 0.149);
const MUTED = rgb(0.541, 0.478, 0.427);
const ACCENT = rgb(0.824, 0.388, 0.306);

export async function POST() {
  const ctx = await getFamilyContext();
  if (!ctx) return NextResponse.json({ error: 'Tu sesión expiró.' }, { status: 401 });
  if (ctx.children.length === 0) {
    return NextResponse.json({ error: 'Primero agrega a tu peque.' }, { status: 400 });
  }

  const child = ctx.children[0];
  const supabase = await createClient();

  const { data } = await supabase
    .from('photos')
    .select('*')
    .eq('child_id', child.id)
    .order('month', { ascending: true });

  const photos = ((data as Photo[] | null) ?? []).filter((p) => p.storage_path || p.url);
  if (photos.length === 0) {
    return NextResponse.json({ error: 'Sube al menos una foto.' }, { status: 400 });
  }

  // La marca de agua y la resolución las decide el servidor a partir de la
  // suscripción leída de la base de datos. Si esto viviera en el cliente,
  // bastaría con editar una variable en la consola para saltarse el muro.
  const { albumWatermark, albumDpi } = ctx.limits;

  const pdf = await PDFDocument.create();
  pdf.setTitle(`El primer año de ${child.name}`);
  pdf.setCreator('Primerizos');

  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);

  // ─── Portada ──────────────────────────────────────────────────────────────
  const cover = pdf.addPage([PAGE_W, PAGE_H]);
  cover.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: CREAM });

  const title = 'El primer año de';
  cover.drawText(title, {
    x: (PAGE_W - serif.widthOfTextAtSize(title, 22)) / 2,
    y: PAGE_H * 0.6,
    size: 22,
    font: serif,
    color: MUTED,
  });

  const nameSize = child.name.length > 12 ? 38 : 52;
  cover.drawText(child.name, {
    x: (PAGE_W - serifBold.widthOfTextAtSize(child.name, nameSize)) / 2,
    y: PAGE_H * 0.52,
    size: nameSize,
    font: serifBold,
    color: INK,
  });

  cover.drawLine({
    start: { x: PAGE_W * 0.35, y: PAGE_H * 0.48 },
    end: { x: PAGE_W * 0.65, y: PAGE_H * 0.48 },
    thickness: 1,
    color: ACCENT,
  });

  const year = new Date(`${child.birth_date}T12:00:00`).getFullYear();
  cover.drawText(String(year), {
    x: (PAGE_W - sans.widthOfTextAtSize(String(year), 12)) / 2,
    y: PAGE_H * 0.44,
    size: 12,
    font: sans,
    color: MUTED,
  });

  // ─── Una página por mes ───────────────────────────────────────────────────
  for (const photo of photos) {
    const bytes = await fetchPhoto(supabase, photo);
    if (!bytes) continue;

    let image;
    try {
      image = await pdf.embedJpg(bytes);
    } catch {
      try {
        image = await pdf.embedPng(bytes);
      } catch {
        continue; // formato que pdf-lib no soporta: se salta esa página
      }
    }

    const page = pdf.addPage([PAGE_W, PAGE_H]);
    page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: CREAM });

    // Marco: márgenes generosos arriba y a los lados, más aire abajo para el pie
    const margin = 18 * MM + BLEED;
    const frameW = PAGE_W - margin * 2;
    const frameH = PAGE_H - margin - 40 * MM;

    const scale = Math.min(frameW / image.width, frameH / image.height);
    const w = image.width * scale;
    const h = image.height * scale;

    page.drawImage(image, {
      x: (PAGE_W - w) / 2,
      y: PAGE_H - margin - h,
      width: w,
      height: h,
    });

    const label = monthLabel(photo.month);
    page.drawText(label, {
      x: (PAGE_W - serifBold.widthOfTextAtSize(label, 20)) / 2,
      y: 26 * MM,
      size: 20,
      font: serifBold,
      color: INK,
    });

    if (photo.caption) {
      const caption = photo.caption.slice(0, 90);
      page.drawText(caption, {
        x: (PAGE_W - sans.widthOfTextAtSize(caption, 10)) / 2,
        y: 19 * MM,
        size: 10,
        font: sans,
        color: MUTED,
      });
    }

    if (albumWatermark) {
      const mark = 'primerizos.app';
      page.drawText(mark, {
        x: PAGE_W / 2 - 90,
        y: PAGE_H / 2 - 40,
        size: 40,
        font: sans,
        color: rgb(0.6, 0.6, 0.6),
        opacity: 0.18,
        rotate: degrees(35),
      });
    }
  }

  const bytes = await pdf.save();

  return new NextResponse(Buffer.from(bytes) as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="album-${slug(child.name)}.pdf"`,
      'Cache-Control': 'no-store',
      'X-Album-Dpi': String(albumDpi),
    },
  });
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/** Descarga los bytes de la foto: del bucket privado, o de la URL antigua. */
async function fetchPhoto(supabase: SupabaseServerClient, photo: Photo): Promise<Uint8Array | null> {
  try {
    if (photo.storage_path) {
      const { data } = await supabase.storage.from('baby-photos').download(photo.storage_path);
      if (!data) return null;
      return new Uint8Array(await data.arrayBuffer());
    }
    if (photo.url) {
      const res = await fetch(photo.url);
      if (!res.ok) return null;
      return new Uint8Array(await res.arrayBuffer());
    }
  } catch {
    return null;
  }
  return null;
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'bebe';
}
