// Pure presenter-name helpers (no server-only imports) shared by the data
// layer, the sitemap, and the page components.

/** Keys that are labels in the session data, not people. They stay visible as
 * text on session pages but never get a presenter page, a sitemap entry or an
 * entry on /presenters. next.config.mjs redirects their old URLs. */
export const NON_PERSON_KEYS: ReadonlySet<string> = new Set([
  'various',
  'group-discussion',
  'board-of-directors',
  'unnamed-volunteer-firefighter',
])

/** One spelling per person. Keys are presenterKey() of a variant. */
const NAME_ALIASES: Record<string, string> = {
  'apurva-roy-choudhury': 'Apurva Roy Choudhary',
  'apurva-roy-chaudhary': 'Apurva Roy Choudhary',
}

export function presenterKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export interface PresenterRef {
  /** Display name, spelling normalised. */
  name: string
  key: string
  /** True when this key gets a /presenters/<key> page. */
  linkable: boolean
  /** Set for "hosted by X": the credit is X, with a host role. */
  role?: 'host'
}

/**
 * Split a block's `presenter:` field into individual people. Handles
 * "A, B, C", "A and B", "A & B", and "hosted by X" (which maps to presenter X
 * with role host, instead of becoming a bogus "Hosted by X" person).
 */
export function parsePresenters(raw: string | null | undefined): PresenterRef[] {
  const text = raw?.trim()
  if (!text) return []
  const out: PresenterRef[] = []
  for (const part of text.split(/\s*(?:,|&|\band\b)\s*/i)) {
    let name = part.trim()
    if (!name) continue
    let role: 'host' | undefined
    const hosted = name.match(/^hosted\s+by\s+(.+)$/i)
    if (hosted) {
      name = hosted[1].trim()
      role = 'host'
    }
    let key = presenterKey(name)
    if (!key) continue
    const alias = NAME_ALIASES[key]
    if (alias) {
      name = alias
      key = presenterKey(alias)
    }
    out.push({
      name,
      key,
      linkable: !NON_PERSON_KEYS.has(key),
      ...(role ? { role } : {}),
    })
  }
  return out
}
