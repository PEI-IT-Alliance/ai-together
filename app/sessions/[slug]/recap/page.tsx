import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fileStore } from '@/lib/store/filesystem'
import { renderMarkdown } from '@/lib/markdown'
import { KindBadge } from '@/components/KindBadge'
import { Prose } from '@/components/Prose'
import { PresenterNames } from '@/components/PresenterNames'
import { pageMetadata, recapDescription } from '@/lib/seo-meta'
import { SITE, formatDate, weekNumber } from '@/lib/site'

export async function generateStaticParams() {
  const list = await fileStore().list()
  return list.map((s) => ({ slug: s.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const s = await fileStore().get(slug)
  if (!s) return { title: 'Recap', robots: { index: false, follow: true } }
  return pageMetadata({
    title: `${s.meta.title} — recap`,
    description: recapDescription(s.meta),
    path: `/sessions/${slug}/recap`,
    type: 'article',
    // Recaps stay noindex,follow BY DESIGN (decision recorded in the SEO
    // linking PR). A recap is a print/share view that duplicates the session
    // page, so indexing it would compete with /sessions/<date>. "follow" keeps
    // links on it passing through. Recaps are also left out of the sitemap.
    // Ahrefs "Noindex page" warnings for /sessions/*/recap are expected; do
    // not "fix" them by removing this.
    robots: { index: false, follow: true },
  })
}

// Clean single-column print/share view (PRD §9). Navigation is quiet and
// hidden in print.
export default async function RecapPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const session = await fileStore().get(slug)
  if (!session || !session.meta.published) notFound()

  const { meta } = session

  // Neighbouring recaps, published sessions only (list() is newest first).
  const all = await fileStore().list()
  const idx = all.findIndex((x) => x.slug === slug)
  const newer = idx > 0 ? all[idx - 1] : null
  const older = idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null

  const wk = weekNumber(meta.date)
  const blockHtml = await Promise.all(
    session.blocks.map((b) => renderMarkdown(b.body)),
  )

  return (
    <main className="mx-auto max-w-2xl px-6 py-12 print:py-4">
      <p className="eyebrow">
        {SITE.name} · {wk ? `Week ${wk} · ` : ''}
        {formatDate(meta.date)}
      </p>
      <h1 className="mt-2 font-display text-3xl leading-tight text-ink">
        {meta.title}
      </h1>
      <p className="mt-2 text-sm text-ink-soft">
        Hosted by <PresenterNames value={meta.host} />
        {typeof meta.attendance === 'number'
          ? ` · ${meta.attendance} in the room`
          : ''}
        {meta.location ? ` · ${meta.location}` : ''}
      </p>

      <div className="mt-8 flex flex-col gap-6">
        {session.blocks.map((b, i) => (
          <section key={b.index} className="break-inside-avoid">
            <div className="mb-1 flex items-center gap-2">
              <span className="mono text-[0.75rem] text-ink-soft">
                {String(b.index + 1).padStart(2, '0')}
              </span>
              <KindBadge kind={b.meta.kind} />
              {b.meta.presenter && (
                <PresenterNames
                  value={b.meta.presenter}
                  className="text-sm text-ink-soft"
                />
              )}
            </div>
            <h2 className="font-display text-xl text-ink">{b.title}</h2>
            {b.meta.takeaway && (
              <p className="mt-1 border-l-[3px] border-gold pl-3 italic text-ink">
                {b.meta.takeaway}
              </p>
            )}
            {blockHtml[i] && (
              <Prose html={blockHtml[i]} className="mt-2 text-[0.95rem]" />
            )}
            {b.meta.links.length > 0 && (
              <ul className="mt-2 text-sm">
                {b.meta.links.map((l, j) => (
                  <li key={j} className="text-ink-soft">
                    {l.label}: <span className="mono">{l.url}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <p className="mono mt-10 border-t border-rule pt-4 text-[0.72rem] uppercase tracking-wider text-ink-soft">
        {SITE.domain}/sessions/{slug}
      </p>

      <nav
        aria-label="Recap navigation"
        className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-ink-soft print:hidden"
      >
        <span className="flex flex-wrap gap-x-5 gap-y-1">
          <Link href={`/sessions/${slug}`}>← Session page</Link>
          <Link href="/sessions">All sessions</Link>
        </span>
        <span className="flex flex-wrap gap-x-5 gap-y-1">
          {older && <Link href={`/sessions/${older.slug}/recap`}>← Previous recap</Link>}
          {newer && <Link href={`/sessions/${newer.slug}/recap`}>Next recap →</Link>}
        </span>
      </nav>
    </main>
  )
}
