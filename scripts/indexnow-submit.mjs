#!/usr/bin/env node
// Submit changed sitemap URLs to IndexNow (Bing, Yandex, etc.). Run after a
// deploy so the key file is live at https://<host>/<key>.txt.
//
//   INDEXNOW_KEY=<key> node scripts/indexnow-submit.mjs --since 2026-12-01
//   node scripts/indexnow-submit.mjs --dry-run          # list, don't send
//
// Options:
//   --since <YYYY-MM-DD>  only URLs whose sitemap lastModified is on/after it
//                         (default: every URL in the sitemap)
//   --sitemap <url>       default https://ai-together.peiitalliance.com/sitemap.xml
//   --dry-run             print what would be sent
//
// Key: INDEXNOW_KEY from the environment, else the single 32-hex-char
// public/<key>.txt file. The key file name and contents must match.

import { readdirSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const opt = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const dryRun = args.includes('--dry-run')
const since = opt('--since')
const sitemapUrl =
  opt('--sitemap') || 'https://ai-together.peiitalliance.com/sitemap.xml'

function findKey() {
  if (process.env.INDEXNOW_KEY) return process.env.INDEXNOW_KEY.trim()
  const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')
  const files = readdirSync(pub).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f))
  if (files.length !== 1) {
    throw new Error('Set INDEXNOW_KEY (no single public/<key>.txt found).')
  }
  return readFileSync(join(pub, files[0]), 'utf8').trim()
}

if (since && !/^\d{4}-\d{2}-\d{2}/.test(since)) {
  console.error('--since must look like YYYY-MM-DD')
  process.exit(1)
}

const key = findKey()
const host = new URL(sitemapUrl).host
const xml = await (await fetch(sitemapUrl)).text()
const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => ({
  loc: /<loc>(.*?)<\/loc>/.exec(m[1])?.[1],
  lastmod: /<lastmod>(.*?)<\/lastmod>/.exec(m[1])?.[1],
}))
const urlList = entries
  .filter((e) => e.loc)
  .filter((e) => !since || (e.lastmod && e.lastmod.slice(0, 10) >= since))
  .map((e) => e.loc)

console.log(`${urlList.length} of ${entries.length} URLs to submit`)
if (dryRun || urlList.length === 0) {
  for (const u of urlList) console.log(' ', u)
  process.exit(0)
}

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host,
    key,
    keyLocation: `https://${host}/${key}.txt`,
    urlList,
  }),
})
console.log(`IndexNow responded ${res.status} ${res.statusText}`)
if (res.status !== 200 && res.status !== 202) process.exit(1)
