// Shared metadata layer: description templates and one builder for the
// canonical / Open Graph / Twitter block, so every page emits the same shape.
// Pure (no server-only imports) so it is unit-testable.

import type { Metadata } from 'next'
import { formatDateLong, weekNumber } from './site'

export const HOME_DESCRIPTION =
  'AI Together is the weekly hands-on AI session at The Foundry in Charlottetown. Browse recaps, presenters and takeaways from every week.'

/** Served by app/opengraph-image.tsx; resolves against metadataBase. */
export const DEFAULT_OG_IMAGE = '/opengraph-image'

/** Search snippets read best between roughly 110 and 160 characters. */
export const DESC_MIN = 110
export const DESC_MAX = 155

/** Cut at a word boundary so the result is at most `max` characters. */
export function truncateAtWord(text: string, max = DESC_MAX): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  const base = (space > 40 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, '')
  return `${base}…`
}

/** "Week 14 -- Grok Bot" -> { week: 14, topic: "Grok Bot" }. */
export function parseTitle(
  title: string,
  date?: string,
): { week: number | null; topic: string } {
  const m = title.match(/^\s*Week\s+(\d+)\s*(?:--|–|—|-|:|\.)?\s*(.*)$/i)
  const topic = (m ? m[2] : title).trim().replace(/[\s.,;:!?]+$/, '')
  // The title's own week number wins: the weekly cadence moved to Tuesdays, so
  // a date-derived number can be off by one.
  const week = m ? Number(m[1]) : date ? weekNumber(date) : null
  return { week, topic: topic || title.trim() }
}

const sentence = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`)

export function sessionDescription(input: {
  title: string
  date: string
  summary?: string
}): string {
  const summary = input.summary?.trim() ?? ''
  // A substantial hand-written summary is the best description we have.
  if (summary.length >= DESC_MIN) return truncateAtWord(summary)

  const { week, topic } = parseTitle(input.title, input.date)
  const when = formatDateLong(input.date)
  const head = week
    ? `Week ${week} of AI Together at The Foundry in Charlottetown.`
    : 'An AI Together session at The Foundry in Charlottetown.'
  const tail = `Recap, demos and takeaways from ${when}.`
  return truncateAtWord(`${head} ${sentence(topic)} ${tail}`)
}

export function recapDescription(input: { title: string; date: string }): string {
  const { week, topic } = parseTitle(input.title, input.date)
  const label = week ? `Recap of Week ${week}` : 'Recap'
  return truncateAtWord(
    `${label}: ${topic}. Key takeaways, links and demos from the ${formatDateLong(
      input.date,
    )} AI Together session at The Foundry in Charlottetown.`,
  )
}

export function presenterDescription(input: {
  name: string
  /** Titles of the sessions the presenter appeared in (any order). */
  sessionTitles: string[]
}): string {
  const topics = [
    ...new Set(input.sessionTitles.map((t) => parseTitle(t).topic)),
  ]
  const build = (n: number) => {
    const shown = topics.slice(0, n)
    const list =
      shown.length === 0
        ? ''
        : shown.length === 1
          ? shown[0]
          : `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`
    const more = topics.length > n && n > 0 ? ' and more' : ''
    return `${input.name} presented${list ? ` ${list}${more}` : ''} at AI Together, the weekly hands-on AI session at The Foundry on PEI. See their sessions and takeaways.`
  }
  for (const n of [2, 1, 0]) {
    const d = build(n)
    if (d.length <= DESC_MAX) return d
  }
  return truncateAtWord(build(0))
}

export function supplementalDescription(input: {
  title: string
  date: string
  summary?: string
}): string {
  const summary = input.summary?.trim() ?? ''
  if (summary.length >= DESC_MIN) return truncateAtWord(summary)
  return truncateAtWord(
    `${input.title.replace(/[\s.,;:!?]+$/, '')}: reference material from the ${formatDateLong(
      input.date,
    )} AI Together session at The Foundry in Charlottetown. Read it and adapt it.`,
  )
}

/**
 * Canonical + Open Graph + Twitter for one page. `path` is the page's own
 * path ("/" for home); it resolves against metadataBase. `image` defaults to
 * the root app/opengraph-image.
 */
export function pageMetadata(input: {
  title: string
  description: string
  path: string
  type?: 'website' | 'article'
  /** Overrides the default social image (absolute or root-relative URL). */
  image?: string
  robots?: Metadata['robots']
}): Metadata {
  const { title, description, path } = input
  // Next replaces (not merges) a parent's openGraph when a page sets its own,
  // so the default social image has to be named explicitly here.
  const images = [{ url: input.image ?? DEFAULT_OG_IMAGE }]
  return {
    title,
    description,
    alternates: { canonical: path },
    ...(input.robots ? { robots: input.robots } : {}),
    openGraph: {
      title,
      description,
      url: path,
      siteName: 'AI Together Sessions',
      type: input.type ?? 'website',
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images,
    },
  }
}
