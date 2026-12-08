#!/usr/bin/env node
// Crawl a running server and fail on any internal link or asset that returns
// 4xx/5xx, or any HTML page with no outgoing internal links.
//
//   pnpm build && pnpm start -p 3201 &   # then:
//   pnpm check:links                     # BASE_URL defaults to :3201
//   BASE_URL=http://localhost:3000 pnpm check:links
//
// Seeds: / , /sitemap.xml entries (host rewritten to BASE_URL), and every
// /sessions/<slug>/recap page. Then follows internal href/src found in HTML.

const BASE = (process.env.BASE_URL || 'http://localhost:3201').replace(/\/$/, '')
const origin = new URL(BASE).origin

function toLocal(href, from) {
  if (!href || /^(mailto:|tel:|javascript:|data:|#)/i.test(href)) return null
  let u
  try {
    u = new URL(href, from)
  } catch {
    return null
  }
  // Absolute links to the production host are internal too; check them locally.
  const prodHost = /^(www\.)?(ai-?together\.peiitalliance\.com)$/i
  if (u.origin !== origin && !prodHost.test(u.hostname)) return null
  return u.pathname + u.search
}

async function get(path) {
  const res = await fetch(origin + path, { redirect: 'follow' })
  const type = res.headers.get('content-type') || ''
  const body = type.includes('text/html') || type.includes('xml') ? await res.text() : ''
  if (!body) await res.arrayBuffer().catch(() => {})
  return { status: res.status, type, body }
}

const queue = []
const seen = new Set()
const referrers = new Map() // path -> first page that linked to it
function enqueue(path, from) {
  const clean = path.split('#')[0]
  if (!clean || seen.has(clean)) return
  seen.add(clean)
  referrers.set(clean, from)
  queue.push(clean)
}

enqueue('/', '(seed)')
try {
  const sm = await get('/sitemap.xml')
  for (const m of sm.body.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const p = toLocal(m[1], origin)
    if (p) enqueue(p, '/sitemap.xml')
  }
} catch (e) {
  console.error(`Cannot reach ${origin}: ${e.message}. Start the server first.`)
  process.exit(2)
}
// Recaps are noindex, so they are not in the sitemap; seed them explicitly.
for (const p of [...seen]) {
  const m = p.match(/^\/sessions\/(\d{4}-\d{2}-\d{2})$/)
  if (m) enqueue(`/sessions/${m[1]}/recap`, '(seed: recap)')
}

const broken = []
const noLinks = []
let pages = 0

while (queue.length) {
  const path = queue.shift()
  let r
  try {
    r = await get(path)
  } catch (e) {
    broken.push({ path, status: `fetch failed (${e.message})`, from: referrers.get(path) })
    continue
  }
  if (r.status >= 400) {
    broken.push({ path, status: r.status, from: referrers.get(path) })
    continue
  }
  if (!r.type.includes('text/html')) continue
  pages++
  let internal = 0
  for (const m of r.body.matchAll(/\s(?:href|src)=["']([^"']+)["']/g)) {
    const href = m[1].replace(/&amp;/g, '&')
    const p = toLocal(href, origin + path)
    if (!p) continue
    // Next image optimizer and RSC internals are not content links.
    if (p.startsWith('/_next/')) {
      if (p.startsWith('/_next/image')) enqueue(p, path)
      continue
    }
    if (m[0].trim().startsWith('href')) internal++
    enqueue(p, path)
  }
  if (internal === 0) noLinks.push(path)
}

console.log(`Checked ${seen.size} URLs (${pages} pages) against ${origin}`)
if (noLinks.length) {
  console.error(`\nPages with no outgoing internal links (${noLinks.length}):`)
  for (const p of noLinks) console.error(`  ${p}`)
}
if (broken.length) {
  console.error(`\nBroken (${broken.length}):`)
  for (const b of broken) console.error(`  ${b.status}  ${b.path}   <- ${b.from}`)
}
if (broken.length || noLinks.length) process.exit(1)
console.log('0 broken internal links.')
