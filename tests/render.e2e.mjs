// Rendered checks in Chromium: every page at phone and desktop width (no sideways scroll, no script
// errors, keyboard skip link works) and the sign-in page in both states. Uses an installed Playwright;
// set PLAYWRIGHT_MODULE to its index.mjs. Screenshots go to $SITE_SCREENSHOTS or the OS temp dir.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createSiteServer } from '../scripts/serve.mjs'

const pw = process.env.PLAYWRIGHT_MODULE || resolve(import.meta.dirname, '../../semaje-meeting-bot/node_modules/playwright/index.mjs')
const { chromium } = await import(pathToFileURL(pw).href)
const shots = process.env.SITE_SCREENSHOTS || join(tmpdir(), 'semaje-site-render')
mkdirSync(shots, { recursive: true })
const pages = readdirSync(resolve(import.meta.dirname, '../site')).filter(f => f.endsWith('.html'))
let browser, plain, linked, plainBase, linkedBase

const listen = server => new Promise(r => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${server.address().port}`)))
before(async () => {
  plain = createSiteServer(); plainBase = await listen(plain)
  linked = createSiteServer(undefined, { '/config.json': JSON.stringify({ appUrl: 'https://semaje.example.org', name: 'Example Org', enterpriseContact: 'mailto:enterprise@example.org' }) })
  linkedBase = await listen(linked)
  browser = await chromium.launch()
})
after(async () => { await browser?.close(); plain?.close(); linked?.close() })

async function visit(base, path, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } })
  const page = await ctx.newPage()
  const problems = []
  page.on('pageerror', e => problems.push(e.message))
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()) })
  page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`) })
  await page.goto(`${base}/${path}`, { waitUntil: 'networkidle' })
  return { page, problems, close: () => ctx.close() }
}

for (const width of [390, 1280]) {
  test(`every page renders cleanly at ${width}px`, async () => {
    for (const f of pages) {
      const { page, problems, close } = await visit(plainBase, f, width)
      try {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        assert.ok(overflow <= 1, `${f} scrolls sideways by ${overflow}px at ${width}`)
        assert.deepEqual(problems, [], `${f} at ${width}`)
        await page.keyboard.press('Tab')
        assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Skip to content', `${f}: first Tab reaches the skip link`)
        await page.screenshot({ path: join(shots, `${f.replace('.html', '')}-${width}.png`), fullPage: true })
      } finally { await close() }
    }
  })
}

test('sign-in: unlinked copy explains setup; linked copy points at the server /login', async () => {
  let { page, problems, close } = await visit(plainBase, 'sign-in.html', 390)
  try {
    assert.ok(await page.getByText("This site isn't linked to a semaje server yet.").isVisible())
    assert.equal(await page.locator('#signin-configured').isVisible(), false)
    assert.deepEqual(problems, [])
  } finally { await close() }
  ;({ page, problems, close } = await visit(linkedBase, 'sign-in.html', 390))
  try {
    const go = page.getByRole('link', { name: 'Go to Example Org' })
    await go.waitFor()
    assert.equal(await go.getAttribute('href'), 'https://semaje.example.org/login')
    assert.equal(await page.locator('#signin-unconfigured').isVisible(), false)
    await page.screenshot({ path: join(shots, 'sign-in-linked-390.png'), fullPage: true })
    assert.deepEqual(problems, [])
  } finally { await close() }
})

test('pricing: enterprise contact appears only when configured', async () => {
  let { page, problems, close } = await visit(plainBase, 'pricing.html', 390)
  try {
    assert.equal(await page.locator('#enterprise-contact').isVisible(), false)
    assert.ok(await page.getByRole('link', { name: 'github.com/semajehq' }).isVisible())
    assert.deepEqual(problems, [])
  } finally { await close() }
  ;({ page, problems, close } = await visit(linkedBase, 'pricing.html', 390))
  try {
    const link = page.getByRole('link', { name: 'Talk to us about an enterprise build' })
    await link.waitFor()
    assert.equal(await link.getAttribute('href'), 'mailto:enterprise@example.org')
    await page.screenshot({ path: join(shots, 'pricing-linked-390.png'), fullPage: true })
    assert.deepEqual(problems, [])
  } finally { await close() }
})
