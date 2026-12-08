import { describe, it, expect } from 'vitest'
import { SITE_URL } from './site'
import {
  organizationSchema,
  websiteSchema,
  eventSchema,
  serializeJsonLd,
  ORG_ID,
} from './schema'
import { buildSitemapEntries } from './sitemap-entries'

describe('SITE_URL', () => {
  it('is the hyphenated production origin without a trailing slash', () => {
    expect(SITE_URL).toBe('https://ai-together.peiitalliance.com')
  })
})

describe('JSON-LD', () => {
  it('round-trips through JSON.parse', () => {
    const org = JSON.parse(serializeJsonLd(organizationSchema()))
    expect(org['@type']).toBe('Organization')
    expect(org.name).toBe('PEI IT Alliance')
    expect(org.logo).toMatch(/^https:\/\//)
    const site = JSON.parse(serializeJsonLd(websiteSchema()))
    expect(site['@type']).toBe('WebSite')
    expect(site.publisher).toEqual({ '@id': ORG_ID })
  })

  it('builds an Event that references the organization', () => {
    const e = JSON.parse(
      serializeJsonLd(
        eventSchema({
          slug: '2026-12-02',
          title: 'T',
          date: '2026-12-02',
          address: 'A',
        }),
      ),
    )
    expect(e.url).toBe(`${SITE_URL}/sessions/2026-12-02`)
    expect(e.organizer).toEqual({ '@id': ORG_ID })
    expect(e).not.toHaveProperty('description')
  })

  it('escapes < so content cannot close the script tag', () => {
    expect(serializeJsonLd({ a: '</script>' })).not.toContain('</script>')
  })
})

describe('buildSitemapEntries', () => {
  const entries = buildSitemapEntries({
    sessions: [
      { slug: '2026-08-05', date: '2026-08-05' },
      { slug: '2026-07-29', date: '2026-07-29' },
    ],
    presenterKeys: ['kim-doyle'],
    supplementalPaths: ['/sessions/supplemental/x'],
  })
  const urls = entries.map((e) => e.url)

  it('lists hubs, sessions, presenters and supplemental pages', () => {
    expect(urls).toContain(SITE_URL)
    expect(urls).toContain(`${SITE_URL}/sessions/2026-08-05`)
    expect(urls).toContain(`${SITE_URL}/presenters/kim-doyle`)
    expect(urls).toContain(`${SITE_URL}/sessions/supplemental/x`)
  })
  it('never lists recap or studio pages', () => {
    expect(urls.some((u) => u.includes('/recap') || u.includes('/studio'))).toBe(false)
  })
  it('has unique URLs and dates hubs by the newest session', () => {
    expect(new Set(urls).size).toBe(urls.length)
    expect(entries[0].lastModified).toBe('2026-08-05')
  })
})
