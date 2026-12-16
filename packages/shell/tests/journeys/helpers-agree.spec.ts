// Step 10a, criterion 7: the game helpers give the same numbers in every engine. The test game runs the helpers'
// 600-tick script in the page (behind `?helpers`) and it must end on the hash Bun pinned, here in Chromium and, on
// `phone-webkit`, in WebKit. A different last digit anywhere would split a replay recorded on another machine.
import { agreedHash } from '../fixtures/test-game/src/helpers-agree.ts'
import { expect, open, test } from '../lib/fixture.ts'

test('the helpers script ends on the hash Bun pinned, in this browser engine', async ({ page, game }) => {
  await open(page, game, '?helpers')
  const hash = await page.evaluate(() => (globalThis as unknown as { helpersHash(): string }).helpersHash())
  expect(hash).toBe(agreedHash)
})
