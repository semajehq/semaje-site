// The home page says its demo is a real, uncorrected run. These tests hold it to that.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const json = f => JSON.parse(readFileSync(join(root, 'demo', f), 'utf8'))
const stt = json('stt.json'), voice = json('voice.json'), request = json('tts-request.json')
const h = readFileSync(join(root, 'site/index.html'), 'utf8')
const shown = [...h.matchAll(/<span class="w" data-t="([^"]*)" style="--w:(\d+)">([^<]*)<\/span>/g)]
const bare = s => s.toLowerCase().replace(/[^a-z0-9' ]/g, '').replace(/\s+/g, ' ').trim()

test('the transcript on the page is exactly what semaje-stt returned', () => {
  assert.equal(shown.map(m => m[3]).join(' '), stt.text)
  for (const m of shown) assert.equal(m[1], m[3], 'the width-reserving copy matches the word')
  assert.deepEqual(voice.words.map(w => [w.t, w.s, w.e]), stt.segments.flatMap(s => s.words).map(w => [w.word.trim(), w.start, w.end]))
})

test('"Nothing was corrected" is safe to say: every spoken word came back', () => {
  assert.equal(bare(stt.text), bare(request.text))
})

test('speed and model claims come from the run', () => {
  assert.equal(stt.model, 'base')
  assert.match(h, new RegExp(`transcribed it in ${(stt.timings.transcribeMs / 1000).toFixed(1).replace('.', '\\.')} seconds`))
})

test('word timings are ordered and weights stay inside the font and follow loudness', () => {
  let end = 0
  for (const w of voice.words) { assert.ok(w.s >= end - 0.001 && w.e > w.s && w.e <= voice.duration, w.t); end = w.e; assert.ok(w.w >= 300 && w.w <= 900) }
  assert.equal(Math.min(...voice.words.map(w => w.w)), 300); assert.equal(Math.max(...voice.words.map(w => w.w)), 900)
  assert.ok(Math.abs(voice.loudness.length * voice.step - voice.duration) <= voice.step)
})

test('accuracy bars match the accuracy page', () => {
  const evidence = readFileSync(join(root, 'site/accuracy.html'), 'utf8')
  const bars = [...h.matchAll(/--v:([\d.]+)"><dt>([^<]+)<\/dt><dd>([\d.]+)%/g)]
  assert.equal(bars.length, 3)
  for (const [, v, name, label] of bars) {
    assert.equal(v, label, `${name}: bar length and label agree`)
    assert.match(evidence, new RegExp(`<td>${name}</td><td>Omnilingual \\(automatic\\)</td><td class="num">[^<]*</td><td class="num">${v.replace('.', '\\.')}%`), name)
  }
})

test('limits stay on the page, and media stays small', () => {
  for (const s of ["hasn't been measured in a live meeting yet", "isn't in the browser stores yet", 'Hosted AI providers are not connected']) assert.ok(h.includes(s), s)
  assert.ok(statSync(join(root, 'site/voice.mp3')).size < 200_000); assert.ok(statSync(join(root, 'site/fonts/dm-sans.woff2')).size < 60_000)
})
