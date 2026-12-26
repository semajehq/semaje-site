// Light or dark, chosen the way the Semaje app chooses: a saved choice in localStorage "theme"
// ('light' | 'dark'), else the system setting. Loaded in <head> without defer so the class is set
// before the first paint (no flash). The header button flips and saves the choice.
(() => {
  const root = document.documentElement
  const saved = () => { try { return localStorage.getItem('theme') } catch { return null } }
  const system = () => (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  const current = () => (saved() === 'dark' || saved() === 'light' ? saved() : system())
  const label = t => (t === 'dark' ? 'Use light theme' : 'Use dark theme')
  const apply = t => {
    root.classList.toggle('dark', t === 'dark')
    root.classList.toggle('light', t !== 'dark')
    const b = document.querySelector('.theme-toggle')
    if (b) { b.setAttribute('aria-label', label(t)); b.title = t === 'dark' ? 'Light theme' : 'Dark theme' }
  }
  apply(current())
  document.addEventListener('DOMContentLoaded', () => {
    apply(current())
    // On a phone the nav scrolls sideways: start with the current page in view.
    const nav = document.querySelector('nav.primary ul'), here = nav?.querySelector('[aria-current]')
    if (here) nav.scrollLeft = here.offsetLeft - nav.offsetLeft - 40
    document.querySelector('.theme-toggle')?.removeAttribute('hidden')
    document.querySelector('.theme-toggle')?.addEventListener('click', () => {
      const next = root.classList.contains('dark') ? 'light' : 'dark'
      try { localStorage.setItem('theme', next) } catch { /* private mode: still switch for this page */ }
      apply(next)
    })
  })
  // Follow the system while the visitor hasn't picked.
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (!saved()) apply(system()) })
})()
