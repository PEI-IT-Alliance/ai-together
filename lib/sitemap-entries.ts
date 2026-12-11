// Pure sitemap builder (no server-only imports) so it is unit-testable.
// app/sitemap.ts feeds it the same published data that builds the pages, so
// anything added to or excluded from those pages flows through automatically.
// Recap pages are noindex and are deliberately NOT included.

import { SITE_URL } from './site'

export interface SitemapEntry {
  url: string
  lastModified?: string
  priority: number
}

export interface SitemapInput {
  /** Published sessions, any order. date is YYYY-MM-DD. */
  sessions: { slug: string; date: string }[]
  /** Presenter keys from buildPresenterIndex (the /presenters/[name] pages). */
  presenterKeys: string[]
  /** Paths of published supplemental docs. */
  supplementalPaths: string[]
}

export function buildSitemapEntries(input: SitemapInput): SitemapEntry[] {
  // Home is the bare origin so it matches the canonical Next emits for `/`.
  const u = (path: string) => (path === '/' ? SITE_URL : `${SITE_URL}${path}`)
  const newest = input.sessions.map((s) => s.date).sort().pop()
  const hub = (path: string, priority: number): SitemapEntry => ({
    url: u(path),
    ...(newest ? { lastModified: newest } : {}),
    priority,
  })
  return [
    hub('/', 1),
    hub('/sessions', 0.9),
    hub('/presenters', 0.6),
    hub('/takeaways', 0.7),
    hub('/resources', 0.6),
    hub('/knowledge', 0.6),
    ...input.sessions.map((s) => ({
      url: u(`/sessions/${s.slug}`),
      lastModified: s.date,
      priority: 0.8,
    })),
    ...input.supplementalPaths.map((p) => ({ url: u(p), priority: 0.5 })),
    ...input.presenterKeys.map((k) => ({
      url: u(`/presenters/${k}`),
      priority: 0.4,
    })),
  ]
}
