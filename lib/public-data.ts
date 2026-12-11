import 'server-only'
import { fileStore } from './store/filesystem'
import type { Session } from './types'

// Load every published session in full, newest first. Shared by the derived
// public pages (presenters, takeaways, prev/next).
export async function publishedSessions(): Promise<Session[]> {
  const store = fileStore()
  const summaries = await store.list() // already filtered to published + sorted
  const sessions: Session[] = []
  for (const s of summaries) {
    const full = await store.get(s.slug)
    if (full) sessions.push(full)
  }
  return sessions
}

/** Slugs of the published supplemental docs, served at
 * /sessions/supplemental/<slug>. Exported so the sitemap can list them. */
export async function publishedSupplementalSlugs(): Promise<string[]> {
  const store = fileStore()
  const slugs = await store.listSupplemental()
  const docs = await Promise.all(slugs.map((s) => store.getSupplemental(s)))
  return slugs.filter((_, i) => docs[i]?.meta.published).sort()
}

export function supplementalPath(slug: string): string {
  return `/sessions/supplemental/${slug}`
}
