import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signInTarget } from '../site/sign-in.js'

test('builds the server /login URL from appUrl', () => {
  assert.deepEqual(signInTarget({ appUrl: 'https://semaje.example.org' }), { href: 'https://semaje.example.org/login', name: null })
  assert.equal(signInTarget({ appUrl: 'https://example.org/semaje/?x=1#y', name: ' Example ' }).href, 'https://example.org/semaje/login')
  assert.equal(signInTarget({ appUrl: 'https://example.org', name: ' Example ' }).name, 'Example')
  assert.equal(signInTarget({ appUrl: 'http://localhost:5273' }).href, 'http://localhost:5273/login')
})

test('refuses unsafe or missing targets', () => {
  for (const appUrl of ['', '   ', 'javascript:alert(1)', 'data:text/html,x', 'http://semaje.example.org', 'ftp://x.org', 'not a url', 'https://user:pw@example.org', 42])
    assert.equal(signInTarget({ appUrl }), null, String(appUrl))
  assert.equal(signInTarget(null), null)
  assert.equal(signInTarget({}), null)
})

test('long names are cut so the button stays readable', () => {
  assert.equal(signInTarget({ appUrl: 'https://a.org', name: 'x'.repeat(200) }).name.length, 80)
})
