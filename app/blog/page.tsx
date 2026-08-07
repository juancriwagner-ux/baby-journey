import Link from 'next/link';
import type { Metadata } from 'next';
import { LogoWordmark } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/server';
import { formatDate } from '@/lib/format';
import { SITE } from '@/lib/seo';
import { postSlug } from '@/lib/blog';
import type { BlogPost } from '@/lib/types/database';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Blog para papás y mamás primerizos',
  description:
    'Artículos sobre lactancia, sueño, alimentación, desarrollo y salud del bebé. Escritos para quienes son padres por primera vez.',
  alternates: { canonical: `${SITE.url}/blog` },
};

export default async function BlogIndexPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from('blog_posts')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  const posts = (data as BlogPost[] | null) ?? [];

  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-5">
          <Link href="/"><LogoWordmark /></Link>
          <Button asChild size="sm" className="rounded-full"><Link href="/entrar">Entrar</Link></Button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Blog</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          Lo que nos habría gustado saber antes de ser padres.
        </p>

        {posts.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            Estamos escribiendo los primeros artículos.
          </p>
        ) : (
          <ul className="mt-8 space-y-3">
            {posts.map((post) => (
              <li key={post.id}>
                <Link
                  href={`/blog/${postSlug(post)}`}
                  className="block rounded-2xl border border-border bg-card p-5 transition-colors hover:border-foreground/20"
                >
                  <p className="text-xs font-medium text-primary">{post.category}</p>
                  <h2 className="mt-1 text-balance text-lg font-semibold leading-snug">{post.title}</h2>
                  <p className="mt-2 text-xs text-muted-foreground">{formatDate(post.created_at.slice(0, 10))}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
