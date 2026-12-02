// What should change while the game plays is seen changing: two looks at the running game, 3 seconds apart, in real
// time. A test-game timer once never counted down and every review missed it, because each looked once, half a second
// into play (owner rule, 2026-12-02: previews are shot a few seconds apart).
import { expect, looksApart, open, screenIs, test } from '../lib/fixture.ts'

test('in play, the Time chip counts down and the picture changes, seen 3 seconds apart', async ({ page, game }) => {
  await open(page, game)
  await page.evaluate(() => window['__automata'].send('skip'))
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  const [first, second] = await looksApart(page, 'play', { first: 500, apart: 3000 })
  expect(second.at - first.at).toBeGreaterThanOrEqual(3000)
  // The level gives 6 seconds: about 6 at the first look and about 3 at the second, never the same.
  const before = Number(first.chips['Time'])
  const after = Number(second.chips['Time'])
  expect(first.chips['Time'], 'the Time chip shows a number at the first look').toMatch(/^\d+$/)
  expect(second.chips['Time'], 'the Time chip shows a number at the second look').toMatch(/^\d+$/)
  expect(before - after, `Time went from ${before} to ${after} in 3 seconds`).toBeGreaterThanOrEqual(2)
  expect(first.shot.equals(second.shot), 'the two pictures are the same').toBe(false)
})
