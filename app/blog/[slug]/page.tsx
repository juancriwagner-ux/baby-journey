import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft } from 'lucide-react';
import { LogoWordmark } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/server';
import { formatDate } from '@/lib/format';
import { SITE } from '@/lib/seo';
import { idFromSlug, postSlug, renderBlocks } from '@/lib/blog';
import type { BlogPost } from '@/lib/types/database';

export const revalidate = 3600;

async function getPost(slug: string): Promise<BlogPost | null> {
  const supabase = await createClient();

  const { data: bySlug } = await supabase.from('blog_posts').select('*').eq('slug', slug).maybeSingle();
  if (bySlug) return bySlug as BlogPost;

  // Compatibilidad con los slugs derivados del título + fragmento del id.
  const fragment = idFromSlug(slug);
  if (!fragment) return null;

  const { data } = await supabase.from('blog_posts').select('*').limit(200);
  return ((data as BlogPost[] | null) ?? []).find((p) => p.id.startsWith(fragment)) ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return { title: 'Artículo no encontrado' };

  const description = post.content.replace(/[#•\-]/g, '').trim().slice(0, 155);

  return {
    title: post.title,
    description,
    alternates: { canonical: `${SITE.url}/blog/${postSlug(post)}` },
    openGraph: {
      title: post.title,
      description,
      type: 'article',
      publishedTime: post.created_at,
      url: `${SITE.url}/blog/${postSlug(post)}`,
      images: post.image_url ? [post.image_url] : undefined,
    },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();

  const blocks = renderBlocks(post.content);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: post.title,
            datePublished: post.created_at,
            articleSection: post.category,
            inLanguage: 'es',
            author: { '@type': 'Organization', name: SITE.name },
            publisher: { '@type': 'Organization', name: SITE.name },
          }),
        }}
      />

      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-5">
          <Link href="/"><LogoWordmark /></Link>
          <Button asChild size="sm" className="rounded-full"><Link href="/entrar">Entrar</Link></Button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-10">
        <Link href="/blog" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          Blog
        </Link>

        <article className="mt-6">
          <p className="text-xs font-medium text-primary">{post.category}</p>
          <h1 className="mt-2 text-balance font-serif text-3xl font-semibold leading-tight tracking-tight">{post.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{formatDate(post.created_at.slice(0, 10))}</p>

          <div className="mt-8 space-y-4">
            {blocks.map((block, i) => {
              if (block.type === 'h2') return <h2 key={i} className="pt-4 text-xl font-semibold tracking-tight">{block.text}</h2>;
              if (block.type === 'li') return <p key={i} className="pl-5 text-sm leading-relaxed text-muted-foreground before:-ml-5 before:mr-2 before:content-['•']">{block.text}</p>;
              return <p key={i} className="leading-relaxed text-muted-foreground">{block.text}</p>;
            })}
          </div>
        </article>

        <section className="mt-12 rounded-2xl bg-gradient-to-br from-primary/12 to-accent/40 p-6 text-center">
          <h2 className="text-balance text-lg font-semibold tracking-tight">
            Lleva el registro del primer año
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Lista de esenciales, controles médicos y el álbum de fotos. Gratis.
          </p>
          <Button asChild className="mt-5 h-11 rounded-xl px-6"><Link href="/entrar">Empezar</Link></Button>
        </section>

        <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
          Este contenido es informativo y no reemplaza la consulta con tu pediatra.
        </p>
      </main>
    </>
  );
}
