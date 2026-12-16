// Step 10a, criterion 7, Bun's half: the 600-tick helper script ends on its pinned hash. The journey
// `journeys/helpers-agree.spec.ts` runs the same script in Chromium and WebKit and reads the same pinned hash.
import { expect, test } from 'bun:test'
import { agreedHash, helpersHash } from './fixtures/test-game/src/helpers-agree.ts'

test('every game helper, called for 600 ticks, ends on the one pinned hash in Bun', () => {
  expect(helpersHash()).toBe(agreedHash)
  // Twice in one process: the script keeps nothing between runs.
  expect(helpersHash()).toBe(agreedHash)
})
