#!/usr/bin/env node
// Verify per-page metadata on a running server: every sitemap URL plus every
// session recap. Fails (exit 1) on any problem.
//
//   pnpm build && pnpm start -p 3203 &
//   BASE_URL=http://localhost:3203 pnpm check:meta
//
// Checks: description 110-160 chars and no "TBD"; og:title/description/url/
// image/type present; og:image on the production origin (and reachable
// locally); og:url equals the canonical, which is the page's own production
// URL; twitter:card present; recaps are noindex and absent from the sitemap.

const BASE = (process.env.BASE_URL || 'http://localhost:3203').replace(/\/$/, '')
const PROD = 'https://ai-together.peiitalliance.com'
const MIN = 110
const MAX = 160

const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')

function attrs(tag) {
  const out = {}
  for (const m of tag.matchAll(/([a-zA-Z:-]+)="([^"]*)"/g)) out[m[1]] = decode(m[2])
  return out
}

function parse(html) {
  const meta = {}
  for (const m of html.matchAll(/<meta\s[^>]*>/g)) {
    const a = attrs(m[0])
    const key = a.property || a.name
    if (key && a.content !== undefined && !(key in meta)) meta[key] = a.content
  }
  const canon = html.match(/<link\s[^>]*rel="canonical"[^>]*>/)
  const title = html.match(/<title>([^<]*)<\/title>/)
  return {
    title: title ? decode(title[1]) : '',
    canonical: canon ? attrs(canon[0]).href : '',
    meta,
  }
}

const toLocal = (url) => BASE + new URL(url).pathname.replace(/\/$/, '')
const fetchText = async (url) => {
  const res = await fetch(url, { redirect: 'follow' })
  return { status: res.status, body: await res.text() }
}

const sm = await fetchText(`${BASE}/sitemap.xml`)
if (sm.status !== 200) {
  console.error(`sitemap.xml returned ${sm.status}`)
  process.exit(1)
}
const sitemapUrls = [...sm.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]))

const pages = sitemapUrls.map((u) => ({ url: u, recap: false }))
const recaps = sitemapUrls
  .filter((u) => /\/sessions\/\d{4}-\d{2}-\d{2}$/.test(u))
  .map((u) => ({ url: `${u}/recap`, recap: true }))
pages.push(...recaps)

const rows = []
let failures = 0
const seenDesc = new Map()

for (const { url, recap } of pages) {
  const problems = []
  const local = url === PROD ? BASE + '/' : toLocal(url)
  const { status, body } = await fetchText(local)
  if (status !== 200) {
    problems.push(`HTTP ${status}`)
    rows.push({ path: new URL(url).pathname, problems })
    failures++
    continue
  }
  const { title, canonical, meta } = parse(body)
  const desc = meta.description ?? ''
  const need = ['og:title', 'og:description', 'og:url', 'og:image', 'og:type', 'twitter:card']
  for (const k of need) if (!meta[k]) problems.push(`missing ${k}`)
  if (!title) problems.push('missing <title>')
  if (!desc) problems.push('missing description')
  else if (desc.length < MIN || desc.length > MAX) problems.push(`description ${desc.length} chars`)
  if (/^\s*[*#-] |\]\(/.test(desc)) problems.push('description looks like markdown')
  if (/\bTBD\b/i.test(`${title} ${desc} ${meta['og:description'] ?? ''}`)) problems.push('contains TBD')
  if (meta['og:description'] && meta['og:description'] !== desc) problems.push('og:description differs from description')
  if (meta['og:image'] && !meta['og:image'].startsWith(`${PROD}/`)) problems.push(`og:image host: ${meta['og:image']}`)
  if (/aitogether\./.test(body)) problems.push('contains host "aitogether."')
  if (canonical !== url) problems.push(`canonical ${canonical || '(none)'} != ${url}`)
  if (meta['og:url'] && meta['og:url'] !== canonical) problems.push(`og:url ${meta['og:url']} != canonical`)
  const robots = meta.robots ?? ''
  if (recap && !/noindex/.test(robots)) problems.push('recap is not noindex')
  if (!recap && /noindex/.test(robots)) problems.push('page is noindex but in sitemap')
  if (sitemapUrls.includes(url) && recap) problems.push('recap listed in sitemap')
  if (meta['og:image']) {
    const img = await fetch(BASE + new URL(meta['og:image']).pathname + new URL(meta['og:image']).search)
    await img.arrayBuffer()
    if (img.status !== 200 || !(img.headers.get('content-type') || '').startsWith('image/'))
      problems.push(`og:image not served (${img.status})`)
  }
  if (desc) {
    const prev = seenDesc.get(desc)
    if (prev) problems.push(`duplicate description of ${prev}`)
    else seenDesc.set(desc, new URL(url).pathname)
  }
  if (problems.length) failures++
  rows.push({
    path: new URL(url).pathname + (recap ? '' : ''),
    title: title.length,
    desc: desc.length,
    og: need.filter((k) => meta[k]).length + '/' + need.length,
    problems,
  })
}

console.log('path'.padEnd(52), 'title', 'desc', 'tags', 'result')
for (const r of rows) {
  console.log(
    r.path.padEnd(52),
    String(r.title ?? '-').padStart(5),
    String(r.desc ?? '-').padStart(4),
    String(r.og ?? '-').padStart(4),
    r.problems.length ? 'FAIL ' + r.problems.join('; ') : 'ok',
  )
}
console.log(`\n${pages.length} pages (${sitemapUrls.length} sitemap + ${recaps.length} recaps), ${failures} with problems`)
process.exit(failures ? 1 : 0)
