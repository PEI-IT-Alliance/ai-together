// Old presenter slugs that no longer have a page. `permanent: true` sends a
// 308. Keys come from presenterKey() in lib/presenters.ts.
const presenterRedirects = [
  // Same person, two misspellings. Canonical: "Apurva Roy Choudhary".
  ['apurva-roy-choudhury', '/presenters/apurva-roy-choudhary'],
  ['apurva-roy-chaudhary', '/presenters/apurva-roy-choudhary'],
  // "hosted by Vivian Beer" was parsed as a person; it is Vivian Beer.
  ['hosted-by-vivian-beer', '/presenters/vivian-beer'],
  // Three people were one field ("Michael, Apurva, Romasha"); now split.
  ['michael-apurva-romasha', '/presenters'],
  // A session title that was mistaken for a presenter (Week 18).
  ['hand-it-off-or-hold-it', '/sessions/2026-11-25'],
  // Labels, not people. They stay as text on session pages; no profile pages.
  ['various', '/presenters'],
  ['group-discussion', '/presenters'],
  ['board-of-directors', '/presenters'],
  ['unnamed-volunteer-firefighter', '/presenters'],
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return presenterRedirects.map(([slug, destination]) => ({
      source: `/presenters/${slug}`,
      destination,
      permanent: true,
    }))
  },
}
export default nextConfig
