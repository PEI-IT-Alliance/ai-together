import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fileStore } from '@/lib/store/filesystem'
import { publishedSupplementalSlugs, supplementalPath } from '@/lib/public-data'
import { renderMarkdown } from '@/lib/markdown'
import { Prose } from '@/components/Prose'
import { SiteHeader, SiteFooter } from '@/components/SiteChrome'
import { formatDate, weekNumber } from '@/lib/site'

// Companion docs a session links to (prompts, reference notes). Same layout
// family as the session page, minus the run-of-show stepper.

export const dynamicParams = false

export async function generateStaticParams() {
  return (await publishedSupplementalSlugs()).map((slug) => ({ slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const doc = await fileStore().getSupplemental(slug)
  if (!doc) return { title: 'Not found' }
  return {
    title: doc.meta.title,
    description: doc.meta.summary,
    alternates: { canonical: supplementalPath(slug) },
    openGraph: {
      title: doc.meta.title,
      description: doc.meta.summary,
      type: 'article',
      url: supplementalPath(slug),
    },
  }
}

export default async function SupplementalPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const store = fileStore()
  const doc = await store.getSupplemental(slug)
  if (!doc || !doc.meta.published) notFound()

  const { meta } = doc
  const wk = weekNumber(meta.date)
  const html = await renderMarkdown(
    [doc.intro, ...doc.blocks.map((b) => `## ${b.title}\n\n${b.body}`)].join('\n\n'),
  )

  // Link back to the session this doc belongs to, when that session is live.
  const parent = meta.date ? await store.get(meta.date) : null
  const parentSlug = parent?.meta.published ? parent.slug : null

  return (
    <div>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="eyebrow mb-3">
          {wk ? `Week ${wk} · ` : ''}
          {formatDate(meta.date)}
        </p>
        <h1 className="mb-3 font-display text-4xl text-ink">{meta.title}</h1>
        <p className="mb-8 text-sm text-ink-soft">Hosted by {meta.host}</p>
        <Prose html={html} />
        <nav className="mt-12 flex flex-wrap gap-x-6 gap-y-2 border-t border-rule pt-6 text-sm">
          {parentSlug && (
            <Link href={`/sessions/${parentSlug}`}>← {parent?.meta.title}</Link>
          )}
          <Link href="/sessions">All sessions</Link>
        </nav>
      </main>
      <SiteFooter />
    </div>
  )
}
