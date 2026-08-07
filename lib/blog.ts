import type { BlogPost } from '@/lib/types/database';

/**
 * URL del artículo. Prefiere la columna `slug` si existe; si no, la deriva
 * del título y le anexa un fragmento del id para garantizar unicidad.
 */
export function postSlug(post: Pick<BlogPost, 'id' | 'title' | 'slug'>): string {
  if (post.slug) return post.slug;
  const base = post.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return `${base}-${post.id.slice(0, 8)}`;
}

/** Extrae el id embebido al final del slug generado. */
export function idFromSlug(slug: string): string | null {
  const match = slug.match(/([0-9a-f]{8})$/i);
  return match ? match[1] : null;
}

/**
 * Renderiza el markdown ligero que usan los artículos: títulos `##`, viñetas
 * `•`/`-` y párrafos. No metemos una librería de markdown para esto — el
 * contenido lo escribimos nosotros y el subconjunto es fijo.
 */
export function renderBlocks(content: string) {
  return content.split('\n').reduce<Array<{ type: 'h2' | 'li' | 'p'; text: string }>>((acc, raw) => {
    const line = raw.trim();
    if (!line) return acc;
    if (line.startsWith('## ')) acc.push({ type: 'h2', text: line.slice(3) });
    else if (line.startsWith('• ') || line.startsWith('- ')) acc.push({ type: 'li', text: line.slice(2) });
    else acc.push({ type: 'p', text: line });
    return acc;
  }, []);
}
