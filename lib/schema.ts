// schema.org JSON-LD builders. Pure (no server-only imports) so they can be
// unit tested. Entities share stable @ids so they can reference each other.

import { SITE, SITE_URL } from './site'

export const ORG_ID = `${SITE.orgUrl}/#organization`
export const WEBSITE_ID = `${SITE_URL}/#website`

export function organizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORG_ID,
    name: SITE.orgName,
    url: SITE.orgUrl,
    logo: SITE.orgLogo,
  }
}

export function websiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: SITE.name,
    url: SITE_URL,
    publisher: { '@id': ORG_ID },
  }
}

export interface EventInput {
  slug: string
  title: string
  date: string
  summary?: string
  address: string
  imageUrl?: string
  imageCaption?: string
}

export function eventSchema(e: EventInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: e.title,
    url: `${SITE_URL}/sessions/${e.slug}`,
    startDate: e.date,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    location: { '@type': 'Place', name: 'The Foundry', address: e.address },
    organizer: { '@id': ORG_ID },
    ...(e.summary ? { description: e.summary } : {}),
    ...(e.imageUrl
      ? {
          image: {
            '@type': 'ImageObject',
            url: e.imageUrl,
            ...(e.imageCaption ? { caption: e.imageCaption } : {}),
          },
        }
      : {}),
  }
}

/** Serialize for an inline <script>. Escapes `<` so content can't close it. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
