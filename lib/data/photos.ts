import { createClient } from '@/lib/supabase/server';
import type { Photo } from '@/lib/types/database';

export interface PhotoWithUrl extends Photo {
  displayUrl: string | null;
}

/**
 * Las fotos de bebés viven en un bucket privado, así que no tienen URL pública.
 * Firmamos una URL de vida corta por foto para poder mostrarlas.
 *
 * Las fotos antiguas (`is_legacy_public`) siguen en el bucket público original
 * y se sirven por su `url` hasta que se migren.
 */
export async function withSignedUrls(photos: Photo[], expiresIn = 3600): Promise<PhotoWithUrl[]> {
  const supabase = await createClient();

  const paths = photos.map((p) => p.storage_path).filter((p): p is string => !!p);

  let signed = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await supabase.storage.from('baby-photos').createSignedUrls(paths, expiresIn);
    signed = new Map(
      (data ?? [])
        .filter((d): d is typeof d & { path: string; signedUrl: string } => !!d.path && !!d.signedUrl)
        .map((d) => [d.path, d.signedUrl]),
    );
  }

  return photos.map((p) => ({
    ...p,
    displayUrl: p.storage_path ? (signed.get(p.storage_path) ?? null) : p.url,
  }));
}

/** Las 13 posiciones del álbum: recién nacido más los 12 meses. */
export function albumSlots(photos: PhotoWithUrl[]): Array<{ month: number; photo: PhotoWithUrl | null }> {
  const byMonth = new Map(photos.map((p) => [p.month, p]));
  return Array.from({ length: 13 }, (_, month) => ({ month, photo: byMonth.get(month) ?? null }));
}
