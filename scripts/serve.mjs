// Local preview: node scripts/serve.mjs [port]. Serves site/ on 127.0.0.1 only. No dependencies.
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../site')
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' }

export function createSiteServer(root = ROOT, overrides = {}) {
  return http.createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    if (overrides[path]) { res.writeHead(200, { 'Content-Type': TYPES[extname(path)] || 'text/plain' }); return res.end(overrides[path]) }
    const file = normalize(join(root, path.endsWith('/') ? path + 'index.html' : path))
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403); return res.end() }
    try {
      const body = await readFile(file)
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' })
      res.end(body)
    } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found') }
  })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.argv[2] || 4321)
  createSiteServer().listen(port, '127.0.0.1', () => console.log(`semaje-site on http://127.0.0.1:${port}`))
}
