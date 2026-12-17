// Criterion 9 of the stack move: a game's own code subscribes to the shell's `events` and hears pause, resume, win,
// lose and a lost pad, in the order the journey makes them. The test game writes what it hears to `heard`.
import { type Page } from '@playwright/test'
import { choose, expect, open, pause, padPress, padStandIn, screenIs, test, walkTo } from '../lib/fixture.ts'

const heard = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...(globalThis as unknown as { heard: string[] }).heard])

test('a game hears pause, resume, win, lose and a lost pad on the shell events, in order', async ({
  page,
  shortGame: game,
}) => {
  await padStandIn(page)
  await open(page, game)
  await padPress(page, 0)
  await screenIs(page, 'menu')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  expect(await heard(page)).toEqual([])

  await pause(page)
  await screenIs(page, 'pause')
  await choose(page, 'Resume')
  await screenIs(page, 'play')
  expect(await heard(page)).toEqual(['pause', 'resume'])

  // oxlint-disable no-await-in-loop -- the stars are caught one after another
  for (const [score, [x, y]] of [
    [1, [300, 160]],
    [2, [420, 250]],
    [3, [520, 90]],
  ] as const) {
    await walkTo(page, x, y)
    await page.waitForFunction(
      (n) => window['__automata'].state().game.score >= n || window['__automata'].state().outcome !== null,
      score,
    )
  }
  // oxlint-enable no-await-in-loop
  await screenIs(page, 'win')
  await choose(page, 'Main menu')
  await screenIs(page, 'menu')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  await page.evaluate(() => window['__automata'].feed(null))
  await screenIs(page, 'lose')
  await choose(page, 'Try again')
  await screenIs(page, 'play')

  await page.evaluate(() => {
    const pad = (window as unknown as Record<string, { connected: boolean }>)['__pad']
    if (pad) pad.connected = false
  })
  await screenIs(page, 'pause')
  // A lost pad is said first, then the pause it causes.
  expect(await heard(page)).toEqual(['pause', 'resume', 'win', 'lose', 'padLost', 'pause'])
})
