// Reads config.json ({"enterpriseContact": "https://…" or "mailto:…"}) and shows the enterprise contact button.
// Only https: and mailto: are accepted. Without one, the page keeps its GitHub fallback sentence.
export function contactTarget(config) {
  const raw = typeof config?.enterpriseContact === 'string' ? config.enterpriseContact.trim() : ''
  if (!raw) return null
  let url
  try { url = new URL(raw) } catch { return null }
  if (url.protocol === 'mailto:') return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(url.pathname) ? url.href : null
  if (url.protocol !== 'https:' || url.username || url.password) return null
  return url.href
}

if (typeof document !== 'undefined') {
  fetch('config.json', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null)
    .then(config => {
      const href = contactTarget(config)
      if (!href) return
      document.getElementById('enterprise-contact-link').href = href
      document.getElementById('enterprise-contact').hidden = false
      document.getElementById('enterprise-contact-missing').hidden = true
    })
}
