import { expect, test } from 'bun:test'
import { decodeSnapshot, encodeSnapshot } from '../../../src/features/snapshot/snapshot.ts'

test('base64 preserves every byte across chunk boundaries', () => {
  const bytes = Uint8Array.from({ length: 65537 }, (_, index) => index % 256)
  expect(decodeSnapshot(encodeSnapshot(bytes))).toEqual(bytes)
})
