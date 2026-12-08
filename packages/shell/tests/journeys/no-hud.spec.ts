// C9 of the full integration spec: a flow whose play state says `"play": true` and names no HUD plays the game with
// nothing over it, and pause and resume still work. The test game's own flow, which names a HUD, is every other journey.
import { expect, open, screenIs, test } from '../lib/fixture.ts'

test('C9: a play state with no HUD plays with nothing over the game, and pauses and resumes', async ({
  page,
  game,
}) => {
  await page.route('**/screens/flow.json', async (route) => {
    const response = await route.fetch()
    const flow = (await response.json()) as { screens: Record<string, { hud?: string; play?: boolean }> }
    flow.screens.play = { play: true, on: { pause: 'pause', win: 'win', lose: 'lose' } } as never
    await route.fulfill({ response, json: flow })
  })
  await open(page, game)
  await page.evaluate(() => window['__automata'].send('skip'))
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  const from = await page.evaluate(() => window['__automata'].state().tick)
  await page.waitForFunction((start) => window['__automata'].state().tick > start + 30, from)
  // Nothing of the shell is drawn over the game: no HUD, no card, no scrim. Words only a screen reader reads (the
  // saving sign's "Saving") are not drawn.
  const over = await page.evaluate(() =>
    [...document.querySelectorAll('.automata-shell .layer > *')]
      .filter((part) => !['popups', 'touch', 'sr-only'].some((name) => part.classList.contains(name)))
      .filter((part) => part.getBoundingClientRect().width > 0)
      .map((part) => part.className),
  )
  expect(over).toEqual([])
  expect(await page.locator('.automata-shell .hud').count()).toBe(0)

  // With no HUD there is no pause button on the screen; Esc, a pad's Start or the game's own button pause it.
  await page.evaluate(() => window['__automata'].send('pause'))
  await screenIs(page, 'pause')
  await page.evaluate(() => window['__automata'].send('resume'))
  await screenIs(page, 'play')
})
