'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Camera, Download, Loader2, Sparkles, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { deletePhoto, registerPhoto } from '@/lib/actions/photos';
import { monthLabel } from '@/lib/format';
import type { PhotoWithUrl } from '@/lib/data/photos';
import { cn } from '@/lib/utils';

const MAX_EDGE = 2000; // suficiente para imprimir a 300 ppp en 16 cm

/**
 * Reduce la foto antes de subirla.
 *
 * Un iPhone produce archivos de 5-12 MB. Sin esto, un álbum de 13 fotos son
 * ~100 MB por familia: lento de subir con datos móviles y caro de almacenar.
 * A 2000px del lado largo todavía imprime bien y pesa una fracción.
 */
async function downscale(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));

  if (scale === 1 && file.size < 1_500_000) return file;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  return new Promise((resolve) =>
    canvas.toBlob((blob) => resolve(blob ?? file), 'image/jpeg', 0.88),
  );
}

export function AlbumGrid({
  slots, familyId, childId, childName, isPremium,
}: {
  slots: Array<{ month: number; photo: PhotoWithUrl | null }>;
  familyId: string;
  childId: string;
  childName: string;
  isPremium: boolean;
}) {
  const [uploading, setUploading] = useState<number | null>(null);
  const [error, setError] = useState('');
  const router = useRouter();

  const filled = slots.filter((s) => s.photo).length;

  async function upload(month: number, file: File) {
    setUploading(month);
    setError('');

    try {
      const blob = await downscale(file);
      const path = `${familyId}/${childId}/${month}-${Date.now()}.jpg`;

      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from('baby-photos')
        .upload(path, blob, { contentType: 'image/jpeg', upsert: false });

      if (uploadError) {
        setError('No pudimos subir la foto. Inténtalo de nuevo.');
        return;
      }

      const result = await registerPhoto({ childId, month, storagePath: path });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    } catch {
      setError('No pudimos procesar la imagen. Prueba con otra.');
    } finally {
      setUploading(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-baseline justify-between">
          <p className="text-sm">
            <span className="tabular text-2xl font-semibold">{filled}</span>
            <span className="text-muted-foreground"> de 13 fotos</span>
          </p>
          <p className="tabular text-sm font-semibold text-primary">{Math.round((filled / 13) * 100)}%</p>
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar" aria-valuenow={filled} aria-valuemin={0} aria-valuemax={13}
          aria-label="Fotos del álbum"
        >
          <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${(filled / 13) * 100}%` }} />
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {slots.map(({ month, photo }) => (
          <MonthSlot
            key={month}
            month={month}
            photo={photo}
            uploading={uploading === month}
            onPick={(file) => upload(month, file)}
          />
        ))}
      </div>

      <ExportActions filled={filled} isPremium={isPremium} childName={childName} slots={slots} />
    </div>
  );
}

function MonthSlot({
  month, photo, uploading, onPick,
}: {
  month: number;
  photo: PhotoWithUrl | null;
  uploading: boolean;
  onPick: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const toast = useToast();

  return (
    <div className="space-y-1.5">
      <div className="group relative aspect-square overflow-hidden rounded-2xl border border-border bg-muted">
        {photo?.displayUrl ? (
          <>
            <Image
              src={photo.displayUrl}
              alt={`${monthLabel(month)}`}
              fill
              sizes="(max-width: 640px) 50vw, 33vw"
              className="object-cover"
              unoptimized
            />
            <button
              onClick={() =>
                startTransition(async () => {
                  const result = await deletePhoto(photo.id);
                  if (result.ok) { toast('Foto eliminada'); router.refresh(); }
                  else toast(result.error, 'destructive');
                })
              }
              disabled={pending}
              aria-label={`Eliminar la foto de ${monthLabel(month)}`}
              className="absolute right-2 top-2 rounded-lg bg-background/85 p-1.5 text-muted-foreground opacity-0 backdrop-blur transition-opacity hover:text-destructive focus:opacity-100 group-hover:opacity-100"
            >
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
            </button>
          </>
        ) : (
          <button
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
          >
            {uploading ? <Loader2 className="size-6 animate-spin" /> : <Camera className="size-6" />}
            <span className="text-xs">{uploading ? 'Subiendo…' : 'Agregar'}</span>
          </button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onPick(file);
            e.target.value = '';
          }}
        />
      </div>

      <p className={cn('text-center text-xs', photo ? 'font-medium' : 'text-muted-foreground')}>
        {monthLabel(month)}
      </p>
    </div>
  );
}

/** Descarga del PDF imprimible y del collage cuadrado para redes. */
function ExportActions({
  filled, isPremium, childName, slots,
}: {
  filled: number;
  isPremium: boolean;
  childName: string;
  slots: Array<{ month: number; photo: PhotoWithUrl | null }>;
}) {
  const [busy, setBusy] = useState<'pdf' | 'collage' | null>(null);
  const [error, setError] = useState('');

  async function downloadPdf() {
    setBusy('pdf');
    setError('');
    try {
      const res = await fetch('/api/album/pdf', { method: 'POST' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? 'No pudimos generar el álbum.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `album-${childName.toLowerCase().replace(/\s+/g, '-')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('No pudimos generar el álbum.');
    } finally {
      setBusy(null);
    }
  }

  /**
   * El collage se arma en el navegador con canvas. Es gratis de operar y
   * escala a cualquier número de usuarios sin tocar el servidor — que importa,
   * porque compartir el collage es el canal de crecimiento orgánico.
   */
  async function downloadCollage() {
    setBusy('collage');
    setError('');
    try {
      const SIZE = 1080;
      const CELL = SIZE / 4;
      const canvas = document.createElement('canvas');
      canvas.width = SIZE;
      canvas.height = SIZE + 120;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Toma las fuentes ya cargadas por next/font (las variables viven en
      // <body>) en vez de hardcodear nombres: así el collage sigue la
      // identidad de marca sin duplicarla.
      const root = getComputedStyle(document.body);
      const displayFont = root.getPropertyValue('--font-display').trim() || 'Georgia, serif';
      const bodyFont = root.getPropertyValue('--font-body').trim() || 'ui-sans-serif, sans-serif';

      ctx.fillStyle = '#f9f4ee';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const withPhotos = slots.filter((s) => s.photo?.displayUrl);

      await Promise.all(
        withPhotos.slice(0, 16).map(async (slot, i) => {
          const img = new window.Image();
          img.crossOrigin = 'anonymous';
          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
            img.src = slot.photo!.displayUrl!;
          });

          const col = i % 4;
          const row = Math.floor(i / 4);
          const gap = 6;
          const x = col * CELL + gap / 2;
          const y = row * CELL + gap / 2;
          const size = CELL - gap;

          // Recorte cuadrado centrado
          const side = Math.min(img.width, img.height);
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(x, y, size, size, 10);
          ctx.clip();
          ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, x, y, size, size);
          ctx.restore();

          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.beginPath();
          ctx.roundRect(x + 8, y + size - 32, 54, 24, 12);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '600 14px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(slot.month === 0 ? 'RN' : `${slot.month}m`, x + 35, y + size - 15);
        }),
      );

      ctx.fillStyle = '#15100e';
      ctx.font = `500 40px ${displayFont}`;
      ctx.textAlign = 'center';
      ctx.fillText(`El primer año de ${childName}`, SIZE / 2, SIZE + 55);
      ctx.fillStyle = '#57514d';
      ctx.font = `400 22px ${bodyFont}`;
      ctx.fillText('primerizos.app', SIZE / 2, SIZE + 92);

      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `primer-ano-${childName.toLowerCase().replace(/\s+/g, '-')}.jpg`;
        a.click();
        URL.revokeObjectURL(url);
      }, 'image/jpeg', 0.92);
    } catch {
      setError('No pudimos armar el collage. Vuelve a intentarlo.');
    } finally {
      setBusy(null);
    }
  }

  if (filled === 0) return null;

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Llévate el álbum</h2>

      <div className="grid gap-2 sm:grid-cols-2">
        <Button onClick={downloadPdf} disabled={busy !== null} variant="outline" className="h-12 gap-2 rounded-xl">
          {busy === 'pdf' ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          PDF para imprimir
        </Button>
        <Button onClick={downloadCollage} disabled={busy !== null} variant="outline" className="h-12 gap-2 rounded-xl">
          {busy === 'collage' ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          Imagen para redes
        </Button>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {!isPremium && (
        <p className="flex items-start gap-2 rounded-xl bg-primary/8 px-3 py-2.5 text-xs leading-relaxed">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span>
            El PDF gratis sale en baja resolución y con nuestra marca.{' '}
            <Link href="/premium" className="font-semibold text-primary underline underline-offset-2">
              Con Premium
            </Link>{' '}
            lo descargas listo para imprenta, a 300 ppp y sin marca.
          </span>
        </p>
      )}
    </div>
  );
}
