// The home page's speech animation. Everything moves to one real recording: the loudness curve and word
// timings in #voice come from semaje-tts and semaje-stt (scripts/build_demo.py).
// On load it runs through once without sound, then rests. Nothing loops. With reduced motion, nothing
// moves until the visitor presses play. Without JavaScript the full transcript is simply there.
const $ = id => document.getElementById(id)
const { duration, step, loudness, words } = JSON.parse($('voice').textContent)
const still = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const loudAt = t => { const i = clamp(t / step - 0.5, 0, loudness.length - 1), a = Math.floor(i); return loudness[a] + ((loudness[a + 1] ?? 0) - loudness[a]) * (i - a) }
const mmss = t => `0:${String(Math.floor(t)).padStart(2, '0')}`

// Phrases: runs of words separated by a pause. Captions show one phrase; the call changes speaker on each.
const phrases = []
words.forEach((w, i) => { if (!i || w.s - words[i - 1].e > 0.25) phrases.push([]); phrases.at(-1).push(w) })
const phraseAt = t => { let k = 0; phrases.forEach((p, i) => { if (p[0].s <= t) k = i }); return k }

/* ── Player: one clock, with sound (the audio element) or silent (the frame time) ── */
const audio = new Audio(); audio.preload = 'none'; audio.src = $('stage').dataset.src
let t = still.matches ? duration : 0, mode = 'idle', last = 0, frame = 0, stopAt = duration
const button = $('play'), seek = $('seek'), stage = $('stage'), spans = [...$('spoken').children]
const canvas = $('wave').querySelector('canvas'), ctx = canvas.getContext('2d')
let bars = [], W = 0, H = 0

function paintWords() {
  words.forEach((w, i) => {
    const el = spans[i], now = t >= w.s && t < w.e && mode !== 'idle'
    const state = now ? 'now' : t >= w.s ? 'said' : 'next'
    if (el.dataset.is !== state) { el.dataset.is = state; if (!now) el.style.fontWeight = '' }
    // While a word is being said its weight rides the voice, never past the width reserved for it.
    if (now) el.style.fontWeight = Math.round(200 + (w.w - 200) * clamp(loudAt(t) * 1.5, 0.15, 1))
  })
}
function size() {
  // Measured from the box, not the canvas, and capped: a canvas must never be able to grow itself.
  const r = $('wave').getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2)
  W = Math.min(r.width, 8000); H = Math.min(r.height, 400); canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0)
  const n = Math.max(40, Math.floor(W / (W < 600 ? 6 : 9)))
  bars = Array.from({ length: n }, (_, i) => ({ at: (i + 0.5) / n * duration, h: bars[Math.floor(i / n * bars.length)]?.h ?? 0 }))
}
function paintWave() {
  const css = getComputedStyle(canvas), ink = css.color, hot = css.getPropertyValue('--hot'), gap = W / bars.length
  let moving = false
  ctx.clearRect(0, 0, W, H)
  bars.forEach((b, i) => {
    const said = b.at <= t, near = mode === 'idle' ? 0 : Math.exp(-(((b.at - t) / 0.22) ** 2))
    const goal = said || near > 0.3 ? Math.max(0.025, loudAt(b.at) * (0.8 + 0.2 * near)) : 0.025
    const d = goal - b.h; b.h = still.matches || Math.abs(d) < 0.002 ? goal : b.h + d * 0.2
    if (b.h !== goal) moving = true
    ctx.fillStyle = near > 0.45 ? hot : ink; ctx.globalAlpha = said || near > 0.45 ? 1 : 0.45
    const h = Math.max(3, b.h * H), w = gap * 0.56
    ctx.beginPath(); ctx.roundRect(i * gap + (gap - w) / 2, (H - h) / 2, w, h, w / 2); ctx.fill()
  })
  return moving
}
function paint() { paintWords(); seek.value = t; seek.setAttribute('aria-valuetext', `${mmss(t)} of ${mmss(duration)}`); return paintWave() }
function tick(now) {
  frame = 0
  if (mode === 'silent') t += Math.min(now - last, 100) / 1000
  if (mode === 'sound') t = audio.currentTime
  last = now
  if (mode !== 'idle' && t >= stopAt) { if (mode === 'sound') audio.pause(); if (stopAt === duration) t = duration; setMode('idle') }
  if (paint() || mode !== 'idle') wake()
}
const wake = () => { if (!frame) frame = requestAnimationFrame(tick) }
function setMode(m) {
  mode = m; last = performance.now()
  button.classList.toggle('on', m === 'sound'); button.querySelector('span').textContent = m === 'sound' ? 'Pause' : 'Play with sound'
  document.documentElement.dataset.voice = m; wake()
}
async function play(from, until = duration) {
  t = from; stopAt = until; setMode('idle') // hold still at the start until the sound is really playing
  try { audio.currentTime = from; await audio.play(); audio.currentTime = from; setMode('sound') }
  catch { setMode('idle') /* the browser refused or the file is missing: stay readable, claim nothing */ }
}
function pause() { audio.pause(); setMode('idle') }

button.hidden = false; $('wave').hidden = false
// The silent run is already moving, so asking for sound starts the recording from the top.
let heard = false
button.addEventListener('click', () => { if (mode === 'sound') return pause(); const from = heard && t < duration - 0.1 ? t : 0; heard = true; play(from) })
seek.addEventListener('input', () => { const to = Number(seek.value); stopAt = duration; heard = true; if (mode === 'silent') setMode('idle'); t = to; if (mode === 'sound') audio.currentTime = to; wake() })
audio.addEventListener('ended', () => { t = duration; setMode('idle') })
new ResizeObserver(() => { size(); wake() }).observe($('wave'))
new MutationObserver(wake).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
size(); if (!still.matches) setMode('silent'); else wake()

/* ── Search the same transcript ── */
const bare = s => s.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, '')
export function search(list, query) {
  const q = bare(query).trim(); if (!q) return []
  return list.flatMap((w, i) => (bare(w.t).startsWith(q) ? [i] : []))
}
function showHits() {
  const found = search(words, $('find').value), some = found.slice(0, 4)
  $('found').textContent = !$('find').value.trim() ? 'Type a word from the recording' : found.length === 0 ? 'No matches in this recording' : `${found.length} ${found.length === 1 ? 'match' : 'matches'}${found.length > 4 ? ', first 4 shown' : ''}`
  $('hits').replaceChildren(...some.map(i => {
    const li = document.createElement('li'), b = document.createElement('button'), time = document.createElement('time'), text = document.createElement('span'), mark = document.createElement('mark')
    const a = Math.max(0, i - 3), z = Math.min(words.length, i + 4), join = l => l.map(w => w.t).join(' ')
    b.type = 'button'; time.textContent = mmss(words[i].s); mark.textContent = words[i].t
    text.append(join(words.slice(a, i)), a < i ? ' ' : '', mark, ' ', join(words.slice(i + 1, z)))
    b.append(time, text); b.addEventListener('click', () => { heard = true; play(Math.max(0, words[a].s - 0.05), words[z - 1].e + 0.12) }); li.append(b); return li
  }))
  $('marks').replaceChildren(...loudness.filter((_, i) => i % 4 === 0).map((v, i) => {
    const bar = document.createElement('i'), at = i * 4 * step; bar.style.height = `${Math.max(8, v * 100)}%`
    if (found.some(k => words[k].s < at + step * 4 && words[k].e > at)) bar.className = 'hit'
    return bar
  }))
}
$('find').addEventListener('input', showHits); showHits()

/* ── Scenes: each plays through once, silently, when it comes into view ── */
const paintScene = {
  captions(el, at) {
    const line = phrases[phraseAt(at)].filter(w => w.s <= at + 0.05).slice(-8).map(w => w.t).join(' ')
    const span = el.querySelector('.caption span'); if (span.textContent !== line) span.textContent = line
    el.querySelector('.talker').style.transform = `translateY(${(-5 * loudAt(at)).toFixed(1)}px)`
  },
  call(el, at) {
    const who = phraseAt(at) % 3
    el.querySelectorAll('.seat:not(.bot)').forEach((s, i) => { s.style.setProperty('--loud', i === who ? loudAt(at).toFixed(2) : 0); s.classList.toggle('talking', i === who && loudAt(at) > 0.08) })
    el.querySelector('.bot').style.setProperty('--loud', (loudAt(at) * 0.4).toFixed(2))
  },
}
const rest = { captions: 7.7, call: 5.3 } // a full caption; someone mid-sentence
const whenSeen = (el, run, threshold = 0.45) => { const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); run() } }, { threshold }); o.observe(el) }
for (const el of document.querySelectorAll('[data-scene]')) {
  const name = el.dataset.scene, draw = at => paintScene[name](el, at)
  draw(rest[name])
  if (!still.matches) whenSeen(el, () => { let start; const go = now => { start ??= now; const at = (now - start) / 1000; if (at < duration) { draw(at); requestAnimationFrame(go) } else draw(rest[name]) }; requestAnimationFrame(go) })
}
if (!still.matches) for (const el of document.querySelectorAll('.wall, .bars')) { el.classList.add('wait'); whenSeen(el, () => el.classList.replace('wait', 'run'), 0.3) }

/* ── One dot per language; a ripple crosses them once ── */
const dots = $('dots'), dctx = dots.getContext('2d'), TOTAL = 1693, ROUTED = 1674, LIT = Number(dots.dataset.measured)
const spread = (k, n) => Math.round((k + 0.5) * TOTAL / n)
const lit = new Set(Array.from({ length: LIT }, (_, k) => spread(k, LIT) + [31, -47, 12, 55, -20, 40, -36][k % 7]))
const unrouted = new Set(Array.from({ length: TOTAL - ROUTED }, (_, k) => spread(k, TOTAL - ROUTED) + 3))
function drawDots(p = 1) {
  const w = Math.min(dots.parentElement.clientWidth - 40, 1200), gap = w < 600 ? 7.6 : 9.6, cols = Math.floor(w / gap), rows = Math.ceil(TOTAL / cols), g = w / cols, h = rows * g + 16, d = Math.min(devicePixelRatio || 1, 2)
  if (dots.width !== Math.round(w * d) || dots.height !== Math.round(h * d)) { dots.width = Math.round(w * d); dots.height = Math.round(h * d); dots.style.height = `${h}px` }
  dctx.setTransform(d, 0, 0, d, 0, 0); dctx.clearRect(0, 0, w, h)
  const css = getComputedStyle(dots), ink = css.color, hot = css.getPropertyValue('--pick')
  for (const pass of [0, 1]) for (let i = 0; i < TOTAL; i++) {
    const on = lit.has(i); if (on !== Boolean(pass)) continue
    const x = (i % cols + 0.5) * g, y = (Math.floor(i / cols) + 0.5) * g + 8
    const wave = p < 1 ? Math.exp(-(((x / w - p * 1.4 + 0.2) / 0.09) ** 2)) : 0
    dctx.globalAlpha = on ? 1 : unrouted.has(i) ? 0.16 : 0.5 + 0.5 * wave; dctx.fillStyle = on ? hot : ink
    dctx.beginPath(); dctx.arc(x, y - wave * 4, on ? g * 0.82 : g * (0.2 + 0.16 * wave), 0, 7); dctx.fill()
  }
}
new ResizeObserver(() => drawDots()).observe(dots)
new MutationObserver(() => drawDots()).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
if (!still.matches) whenSeen(dots, () => { let start; const go = now => { start ??= now; const p = (now - start) / 2200; drawDots(Math.min(p, 1)); if (p < 1) requestAnimationFrame(go) }; requestAnimationFrame(go) }, 0.5)

/* ── Copy the commands ── */
if (navigator.clipboard) {
  const c = $('copy'); c.hidden = false
  c.addEventListener('click', async () => { try { await navigator.clipboard.writeText($('cmds').textContent); c.textContent = 'Copied' } catch { c.textContent = 'Select and copy' } setTimeout(() => { c.textContent = 'Copy' }, 2000) })
}
