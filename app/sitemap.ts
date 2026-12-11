import type { MetadataRoute } from 'next'
import {
  publishedSessions,
  publishedSupplementalSlugs,
  supplementalPath,
} from '@/lib/public-data'
import { buildPresenterIndex } from '@/lib/derive'
import { buildSitemapEntries } from '@/lib/sitemap-entries'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sessions = await publishedSessions()
  const supplemental = await publishedSupplementalSlugs()
  return buildSitemapEntries({
    sessions: sessions.map((s) => ({ slug: s.slug, date: s.meta.date })),
    // Same function that feeds /presenters/[name], so exclusions apply here too.
    presenterKeys: buildPresenterIndex(sessions).map((p) => p.key),
    supplementalPaths: supplemental.map(supplementalPath),
  })
}
