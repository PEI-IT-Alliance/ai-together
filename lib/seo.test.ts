import { describe, it, expect } from 'vitest'
import { SITE_URL } from './site'
import {
  organizationSchema,
  websiteSchema,
  eventSchema,
  serializeJsonLd,
  ORG_ID,
} from './schema'
import { parsePresenters } from './presenters'
import { buildPresenterIndex } from './derive'
import { parseSession } from './parse'
import { buildSitemapEntries } from './sitemap-entries'
import {
  DESC_MAX,
  DESC_MIN,
  pageMetadata,
  parseTitle,
  presenterDescription,
  recapDescription,
  sessionDescription,
  truncateAtWord,
} from './seo-meta'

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

describe('description templates', () => {
  it('parses the week and topic from a title', () => {
    expect(parseTitle('Week 17 - Board of Directors')).toEqual({ week: 17, topic: 'Board of Directors' })
    expect(parseTitle('Week 14 -- Grok Bot')).toEqual({ week: 14, topic: 'Grok Bot' })
    expect(parseTitle('Week 20 - AI in Action: PEI BioAlliance').topic).toBe('AI in Action: PEI BioAlliance')
  })
  it('keeps session descriptions in range, even for a one-word topic', () => {
    const d = sessionDescription({ title: 'Week 12 -- Dots', date: '2026-11-25', summary: 'Week twelve. Dots' })
    expect(d).toBe('Week 12 of AI Together at The Foundry in Charlottetown. Dots. Recap, demos and takeaways from November 25, 2026.')
    expect(d.length).toBeGreaterThanOrEqual(DESC_MIN)
    expect(d.length).toBeLessThanOrEqual(160)
  })
  it('prefers a substantial hand-written summary', () => {
    const s = 'Week one. A few ground rules to set the tone, generating your writing voice, connecting Claude to your Google Drive, and building an app with zero code.'
    expect(sessionDescription({ title: 'Week 1 -- x', date: '2026-07-29', summary: s })).toBe(s)
  })
  it('truncates at a word boundary', () => {
    const t = truncateAtWord('word '.repeat(60))
    expect(t.length).toBeLessThanOrEqual(DESC_MAX)
    expect(t.endsWith('…')).toBe(true)
  })
  it('builds presenter and recap descriptions', () => {
    expect(presenterDescription({ name: 'Kim Doyle', sessionTitles: ['Week 19 - AI applied in event marketing'] })).toContain('Kim Doyle presented AI applied in event marketing at AI Together')
    expect(recapDescription({ title: 'Week 14 -- Grok Bot', date: '2026-10-28' })).toMatch(/^Recap of Week 14: Grok Bot\. /)
  })
  it('gives every page a self canonical, og:url, image and twitter card', () => {
    const m = pageMetadata({ title: 'T', description: 'D', path: '/x' })
    expect(m.alternates?.canonical).toBe('/x')
    expect(m.openGraph).toMatchObject({ url: '/x', images: [{ url: '/opengraph-image' }] })
    expect(m.twitter).toMatchObject({ card: 'summary_large_image' })
  })
})

describe('presenter parsing', () => {
  it('splits a combined field into people', () => {
    expect(parsePresenters('Michael Easter, Apurva Roy Choudhary, Romasha').map((p) => p.name)).toEqual([
      'Michael Easter',
      'Apurva Roy Choudhary',
      'Romasha',
    ])
  })
  it('maps "hosted by X" to presenter X with a host role', () => {
    expect(parsePresenters('hosted by Vivian Beer')).toEqual([
      { name: 'Vivian Beer', key: 'vivian-beer', linkable: true, role: 'host' },
    ])
  })
  it('normalises Apurva spellings to one key', () => {
    for (const v of ['Apurva Roy Choudhury', 'Apurva Roy Chaudhary ', 'Apurva Roy Choudhary']) {
      expect(parsePresenters(v)[0].key).toBe('apurva-roy-choudhary')
    }
  })
  it('marks labels as not linkable', () => {
    for (const v of ['Various', 'Group Discussion', 'Board of Directors', 'Unnamed Volunteer Firefighter']) {
      expect(parsePresenters(v)[0].linkable).toBe(false)
    }
  })
  it('keeps non-people out of the presenter index', () => {
    const md = `---
title: Week 1 - X
date: 2026-07-29
host: Michael Easter
published: true
---

## A

\`\`\`yaml
kind: info
presenter: Various
\`\`\`

## B

\`\`\`yaml
kind: win
presenter: hosted by Vivian Beer, Kim Doyle
\`\`\`
`
    const s = parseSession(md, '2026-07-29')
    expect(buildPresenterIndex([s]).map((p) => p.key)).toEqual(['kim-doyle', 'vivian-beer'])
  })
})
