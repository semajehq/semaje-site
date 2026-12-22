import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contactTarget } from '../site/contact.js'

test('accepts https pages and mailto addresses', () => {
  assert.equal(contactTarget({ enterpriseContact: 'https://example.org/enterprise' }), 'https://example.org/enterprise')
  assert.equal(contactTarget({ enterpriseContact: ' mailto:sales@example.org ' }), 'mailto:sales@example.org')
})

test('refuses unsafe, insecure or empty contacts', () => {
  for (const enterpriseContact of ['', 'http://example.org', 'javascript:alert(1)', 'mailto:nobody', 'https://u:p@example.org', 'data:,x', 7])
    assert.equal(contactTarget({ enterpriseContact }), null, String(enterpriseContact))
  assert.equal(contactTarget(null), null)
})
