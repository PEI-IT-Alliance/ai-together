#!/usr/bin/env node
// Count distinct internal pages that link to each presenter and recap page.
// Fails if any has fewer than MIN (default 2). A page's links to itself do
// not count.
//
//   pnpm build && pnpm start -p 3204 &
//   BASE_URL=http://localhost:3204 pnpm check:inbound

const BASE = (process.env.BASE_URL || 'http://localhost:3201').replace(/\/$/, '')
const origin = new URL(BASE).origin
const MIN = Number(process.env.MIN_INBOUND || 2)

async function html(path) {
  const res = await fetch(origin + path, { redirect: 'manual' })
  const type = res.headers.get('content-type') || ''
  if (res.status !== 200 || !type.includes('text/html')) {
    await res.arrayBuffer().catch(() => {})
    return null
  }
  return res.text()
}

function norm(href) {
  let u
  try {
    u = new URL(href.replace(/&amp;/g, '&'), origin)
  } catch {
    return null
  }
  const prod = /^(www\.)?ai-?together\.peiitalliance\.com$/i
  if (u.origin !== origin && !prod.test(u.hostname)) return null
  const p = u.pathname.replace(/\/$/, '') || '/'
  return p
}

let sitemap
try {
  const res = await fetch(origin + '/sitemap.xml')
  sitemap = await res.text()
} catch (e) {
  console.error(`Cannot reach ${origin}: ${e.message}`)
  process.exit(2)
}
const pages = new Set(['/'])
for (const m of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const p = norm(m[1])
  if (p) pages.add(p)
}
for (const p of [...pages]) {
  const m = p.match(/^\/sessions\/(\d{4}-\d{2}-\d{2})$/)
  if (m) pages.add(`/sessions/${m[1]}/recap`) // noindex, so not in the sitemap
}

const inbound = new Map() // target -> Set(source pages)
for (const page of pages) {
  const body = await html(page)
  if (!body) continue
  for (const m of body.matchAll(/\shref=["']([^"']+)["']/g)) {
    const t = norm(m[1])
    if (!t || t === page) continue
    if (!inbound.has(t)) inbound.set(t, new Set())
    inbound.get(t).add(page)
  }
}

const targets = [...pages]
  .filter((p) => p.startsWith('/presenters/') || p.endsWith('/recap'))
  .sort()
const low = []
console.log(`Inbound internal links (distinct pages), min ${MIN}:`)
for (const t of targets) {
  const n = inbound.get(t)?.size ?? 0
  console.log(`${String(n).padStart(3)}  ${t}`)
  if (n < MIN) low.push(t)
}
const counts = targets.map((t) => inbound.get(t)?.size ?? 0)
console.log(
  `\n${targets.length} pages, min ${Math.min(...counts)}, max ${Math.max(...counts)}`,
)
if (low.length) {
  console.error(`\n${low.length} page(s) below ${MIN}:\n  ${low.join('\n  ')}`)
  process.exit(1)
}
console.log(`All pages have at least ${MIN} inbound links.`)
