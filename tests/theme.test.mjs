// The site wears the app's theme. These gate tests fail when the site's tokens drift from
// semaje-web src/styles/app.css, or when a page loses the shared header pieces.
// SEMAJE_WEB_DIR points at a semaje-web checkout (CI checks it out); default is ../semaje-web.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const site = join(root, 'site')
const css = readFileSync(join(site, 'styles.css'), 'utf8')
const webDir = process.env.SEMAJE_WEB_DIR || resolve(root, '../semaje-web')
const appCssPath = join(webDir, 'src/styles/app.css')
const pages = readdirSync(site).filter(f => f.endsWith('.html'))

// Variables declared directly inside the first rule whose selector is exactly `selector`.
export function tokens(source, selector) {
  const esc = selector.replace(/[.*+?^${}()|[\]\\:]/g, '\\$&')
  const m = source.match(new RegExp(`(?:^|\\n)\\s*${esc}\\s*\\{([^}]*)\\}`))
  if (!m) return null
  return Object.fromEntries([...m[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim().replace(/\s+/g, ' ')]))
}
// Tokens the app declares that the site has no use for.
const APP_ONLY = new Set(['--fg'])
const shared = t => Object.fromEntries(Object.entries(t).filter(([k]) => !APP_ONLY.has(k)))

test('tokens() reads a rule and ignores nested media copies of other selectors', () => {
  const src = ':root {\n  --a: 1;\n  --b:  x  y ;\n}\n.dark { --a: 2; }\n@media (x) {\n  :root:not(.light) { --a: 3; }\n}'
  assert.deepEqual(tokens(src, ':root'), { '--a': '1', '--b': 'x y' })
  assert.deepEqual(tokens(src, '.dark'), { '--a': '2' })
  assert.deepEqual(tokens(src, ':root:not(.light)'), { '--a': '3' })
  assert.equal(tokens(src, '.missing'), null)
})

test('the site has light, dark and no-script dark token sets with the same names', () => {
  const light = tokens(css, ':root'), dark = tokens(css, '.dark'), media = tokens(css, ':root:not(.light):not(.dark)')
  assert.ok(light && dark && media, 'missing a token block')
  assert.deepEqual(media, dark, 'the prefers-color-scheme fallback must equal .dark')
  for (const k of Object.keys(dark)) assert.ok(k in light, `${k} is dark-only`)
})

test('site tokens equal the app tokens', { skip: !existsSync(appCssPath) && `no semaje-web checkout at ${webDir}` }, () => {
  const app = readFileSync(appCssPath, 'utf8')
  const appLight = shared(tokens(app, ':root')), appDark = shared(tokens(app, '.dark'))
  const siteLight = tokens(css, ':root'), siteDark = tokens(css, '.dark')
  for (const [k, v] of Object.entries(appLight)) assert.equal(siteLight[k], v, `light ${k}: site ${siteLight[k]} vs app ${v}`)
  for (const [k, v] of Object.entries(appDark)) assert.equal(siteDark[k], v, `dark ${k}: site ${siteDark[k]} vs app ${v}`)
})

test('every page loads the theme before paint and carries the app header pieces', () => {
  assert.ok(existsSync(join(site, 'theme.js')))
  for (const f of pages) {
    const h = readFileSync(join(site, f), 'utf8')
    const head = h.slice(0, h.indexOf('</head>'))
    assert.match(head, /<script src="theme\.js\?v=\w+"><\/script>/, `${f}: theme.js must load in <head>`)
    assert.doesNotMatch(head, /theme\.js[^>]*\b(defer|async|type="module")/, `${f}: theme.js must run before paint`)
    assert.match(h, /class="brand-mark" aria-hidden="true"><svg/, `${f}: brand mark`)
    assert.match(h, /<span class="brand-name">Semaje<\/span>/, `${f}: brand name`)
    // The toggle needs JavaScript, so it starts hidden and theme.js reveals it.
    assert.match(h, /<button type="button" class="icon-button theme-toggle" aria-label="Use dark theme"[^>]*\bhidden>/, `${f}: theme toggle`)
  }
})

test('theme.js uses the app\'s storage key and values', () => {
  const js = readFileSync(join(site, 'theme.js'), 'utf8')
  assert.match(js, /localStorage\.getItem\('theme'\)/)
  assert.match(js, /localStorage\.setItem\('theme', next\)/)
  assert.match(js, /=== 'dark' \|\| saved\(\) === 'light'/, 'only the two values the app writes are honoured')
})
