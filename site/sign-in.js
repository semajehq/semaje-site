// Reads config.json ({"appUrl": "https://semaje.example.org", "name": "Example Org"}) and points the
// sign-in button at that server's /login page. Only http(s) URLs are accepted, and only https off
// localhost. Without a valid config the page keeps its "not linked yet" note.
export function signInTarget(config) {
  if (!config || typeof config.appUrl !== 'string' || !config.appUrl.trim()) return null
  let url
  try { url = new URL(config.appUrl.trim()) } catch { return null }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) return null
  if (url.username || url.password) return null
  url.pathname = url.pathname.replace(/\/+$/, '') + '/login'
  url.search = ''; url.hash = ''
  const name = typeof config.name === 'string' && config.name.trim() ? config.name.trim().slice(0, 80) : null
  return { href: url.href, name }
}

if (typeof document !== 'undefined') {
  fetch('config.json', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null)
    .then(config => {
      const target = signInTarget(config)
      if (!target) return
      document.getElementById('signin-go').href = target.href
      if (target.name) document.getElementById('signin-name').textContent = target.name
      document.getElementById('signin-configured').hidden = false
      document.getElementById('signin-unconfigured').hidden = true
    })
}
