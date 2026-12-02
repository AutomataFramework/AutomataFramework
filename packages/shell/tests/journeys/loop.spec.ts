// Stage 1a criterion 3: a shell game steps through core's one loop, so a frame that comes 2 seconds late (as after a
// hidden tab) runs at most the core cap of steps, the same as a game with no shell.
import { expect, open, screenIs, test } from '../lib/fixture.ts'

test('in a shell game, a 2-second gap runs at most the core cap of steps', async ({ page, game }) => {
  await page.clock.install()
  await open(page, game)
  await page.evaluate(() => window['__automata'].send('skip'))
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  // The installed clock still runs in real time; paused, only the late frame below moves it.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
  await page.clock.runFor(200)
  const before = await page.evaluate(() => window['__automata'].state().tick)
  await page.clock.fastForward(2000)
  const after = await page.evaluate(() => window['__automata'].state().tick)
  expect(after - before).toBeGreaterThan(0)
  expect(after - before).toBeLessThanOrEqual(6)
})

test('the Time chip counts down while the game plays', async ({ page, game }) => {
  await open(page, game)
  await page.evaluate(() => window['__automata'].send('skip'))
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  const chip = page.locator('.chip', { hasText: 'Time' }).locator('b')
  // The chip's number comes on the first frames of play: read it once it shows (CI once read an empty chip as 0).
  await expect(chip).toHaveText(/\d/)
  const first = Number((await chip.innerText()).replace(/\D/g, ''))
  await expect
    .poll(async () => Number((await chip.innerText()).replace(/\D/g, '')), { timeout: 4000 })
    .toBeLessThan(first)
})
