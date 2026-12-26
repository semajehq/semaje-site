// Gate tests for the static site: deterministic, no network, no dependencies.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const site = join(root, 'site')
const pages = readdirSync(site).filter(f => f.endsWith('.html'))
const html = Object.fromEntries(pages.map(f => [f, readFileSync(join(site, f), 'utf8')]))
const text = s => s.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ')
const NAV_PAGES = ['index.html', 'components.html', 'accuracy.html', 'self-host.html', 'pricing.html']

test('committed pages match the builder output', () => {
  execFileSync('python3', [join(root, 'scripts/build_pages.py'), '--check'], { stdio: 'pipe' })
})

test('every local link and asset exists, and in-page anchors have targets', () => {
  for (const [f, h] of Object.entries(html)) {
    for (const [, ref] of h.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^https:\/\//.test(ref)) continue
      assert.ok(!/^(http:|javascript:|data:)/.test(ref), `${f}: unsafe or insecure link ${ref}`)
      // A '#' placeholder is allowed only on a script-filled button inside a block that starts hidden.
      if (ref === '#') { assert.match(h, /<div[^>]*\bhidden\b[^>]*>(?:(?!<\/div>)[\s\S])*?href="#"/, `${f}: bare # link outside a hidden, script-filled block`); continue }
      const [path, anchor] = ref.split('#')
      const target = path ? path.split('?')[0] : f
      assert.ok(existsSync(join(site, target)), `${f}: broken link ${ref}`)
      if (anchor) assert.ok(html[target]?.includes(`id="${anchor}"`), `${f}: missing anchor #${anchor} in ${target}`)
    }
  }
})

test('every stylesheet, script, icon and recording is addressed by its contents', () => {
  // Without this, a browser holding last week's stylesheet pairs it with today's page (seen in Brave).
  for (const [f, h] of Object.entries(html)) {
    const refs = [...h.matchAll(/(?:href|src|data-src)="([\w./-]+\.(?:css|js|svg|mp3))(?:\?v=(\w+))?"/g)]
    assert.ok(refs.some(r => r[1] === 'styles.css'), f)
    for (const [, path, v] of refs) assert.equal(v, createHash('sha256').update(readFileSync(join(site, path))).digest('hex').slice(0, 10), `${f}: ${path}`)
  }
})

test('no page claims catalog size as accuracy', () => {
  const banned = [/1,?6\d\d\s*\+/, /1,?600\s*languages/i, /\bsupports? (over |more than )?1,?6\d\d/i, /\ball (the )?languages\b/i,
    /\baccurate (in|for) (every|all|1)/i, /\benterprise[- ]ready\b/i, /\bproduction[- ]ready\b/i, /\bbest[- ]in[- ]class\b/i]
  for (const [f, h] of Object.entries(html)) {
    const t = text(h)
    for (const re of banned) assert.ok(!re.test(t), `${f}: banned claim ${re} in "${t.match(re)?.[0]}"`)
    // Catalog-size numbers may appear only with the words that say what they are, and only beside a link to the evidence.
    for (const m of t.matchAll(/1,69[0-9]|1,67[0-9]|1,64[0-9]/g)) {
      const around = t.slice(Math.max(0, m.index - 120), m.index + 160)
      assert.match(around, /list|registry|routed|engine|known by name|entries/i, `${f}: "${m[0]}" without saying it is a catalog count`)
      assert.ok(f === 'accuracy.html' || h.includes('href="accuracy.html"'), `${f}: cites ${m[0]} without linking the evidence`)
    }
  }
})

test('measured-language count equals the languages in the speech recognition tables', () => {
  const h = html['accuracy.html']
  const shown = Number(h.match(/<strong>(\d+)<\/strong><span>languages with speech recognition accuracy/)[1])
  const sttTables = [...h.matchAll(/<h2>(Spot check|Kikuyu and Dholuo|Kenyan languages)[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/g)].map(m => m[2])
  const langs = new Set(sttTables.flatMap(tb => [...tb.matchAll(/<tr><td>([^<]+)<\/td>/g)].map(m => m[1].replace(/^Dholuo$/, 'Luo (Dholuo)'))))
  assert.equal(shown, langs.size, `count ${shown} vs table languages ${[...langs].join(', ')}`)
})

test('every accuracy figure matches the platform evidence doc when it is available', { skip: !existsSync(resolve(root, '../semaje/docs/languages.md')) && 'semaje checkout not beside this repo' }, () => {
  const evidence = readFileSync(resolve(root, '../semaje/docs/languages.md'), 'utf8')
  const figures = [...new Set(text(html['accuracy.html']).match(/\d+(?:\.\d+)?%/g))]
  const missing = figures.filter(p => !evidence.includes(p))
  assert.deepEqual(missing, [], 'figures on accuracy.html not found in semaje/docs/languages.md')
})

test('accessibility basics on every page', () => {
  for (const [f, h] of Object.entries(html)) {
    assert.match(h, /<html lang="en">/, f)
    assert.match(h, /<meta name="viewport" content="width=device-width, initial-scale=1">/, f)
    assert.match(h, /<title>[^<]{5,}<\/title>/, f)
    assert.equal((h.match(/<h1[\s>]/g) || []).length, 1, `${f}: exactly one h1`)
    assert.match(h, /<a class="skip" href="#main">/, f); assert.match(h, /<main id="main">/, f)
    const ids = [...h.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])
    assert.equal(new Set(ids).size, ids.length, `${f}: duplicate ids`)
    for (const img of h.match(/<img\b[^>]*>/g) || []) assert.match(img, /\balt="/, `${f}: img without alt`)
    for (const table of h.match(/<table>[\s\S]*?<\/table>/g) || []) {
      assert.match(table, /<caption>/, `${f}: table without caption`)
      assert.ok(!/<th(?=[\s>])(?![^>]*scope=)/.test(table.match(/<thead>[\s\S]*?<\/thead>/)?.[0] || ''), `${f}: header cell without scope`)
    }
    // Heading levels never skip (h1 → h3 without h2), except card titles inside the components grid.
    const levels = [...h.matchAll(/<h([1-6])[\s>]/g)].map(m => Number(m[1]))
    for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1 || f === 'components.html' || f === 'index.html', `${f}: heading jumps h${levels[i - 1]}→h${levels[i]}`)
    const current = (h.match(/aria-current="page"/g) || []).length
    assert.equal(current, 1, `${f}: one nav item marks the current page`)
  }
  for (const f of NAV_PAGES) assert.ok(html[f], `nav page ${f} exists`)
})

test('every component is introduced on the components page', () => {
  const t = text(html['components.html'])
  for (const name of ['semaje-web', 'semaje-stt', 'semaje-tts', 'semaje-extension', 'semaje-languages', 'semaje-meeting-bot', 'Platform (semaje)', 'Local AI enrichment', 'single sign-on'])
    assert.ok(t.includes(name), `components page mentions ${name}`)
  // Each component card states a limit or what was checked, never only a pitch.
  for (const card of html['components.html'].match(/<section class="card"[\s\S]*?<\/section>/g)) assert.match(card, /Checked:|Limit:|An entry means/, card.slice(0, 80))
})

test('pricing: open source is free, enterprise is billed per engagement, no invented prices or contacts', () => {
  const t = text(html['pricing.html'])
  assert.match(t, /Apache-2\.0/); assert.match(t, /without paying anyone/); assert.match(t, /Billed per engagement/)
  assert.ok(!/[$€£]\s?\d|KES\s?\d|\d+\s?(USD|EUR)|per (month|seat|user)/i.test(t), 'no published prices')
  assert.ok(!/@[a-z0-9-]+\.[a-z]/i.test(html['pricing.html']), 'no hard-coded email address')
  assert.equal(JSON.parse(readFileSync(join(site, 'config.json'), 'utf8')).enterpriseContact, '')
})

test('config.json ships unlinked, so a fresh copy never points at someone else\'s server', () => {
  const cfg = JSON.parse(readFileSync(join(site, 'config.json'), 'utf8'))
  assert.equal(cfg.appUrl, '')
})
