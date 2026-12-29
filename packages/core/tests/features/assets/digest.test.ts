import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { assetDigest } from '../../../src/assets/digest.ts'

test('asset digests match SHA-256 across padding boundaries and unaligned views', () => {
  const source = Uint8Array.from({ length: 3 * 1024 * 1024 + 1 }, (_, i) => (i * 173 + 128) & 255)
  for (const size of [0, 1, 55, 56, 63, 64, 65, 119, 120, 128, 256, source.length - 1]) {
    const bytes = source.subarray(1, size + 1)
    assert.equal(assetDigest(bytes), createHash('sha256').update(bytes).digest('hex'))
  }
})
