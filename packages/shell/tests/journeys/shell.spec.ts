// The journey: splash, skip, menu, New game, play, pause, Main menu (asking first while play is not saved), then win
// and lose, each reached and left. On the phone it goes by touch, on the computer by keys.
import { choose, expect, open, padPress, padStandIn, pause, screenIs, test, walkTo } from '../lib/fixture.ts'

test('splash to menu to play to pause to menu, then a win and a lose', async ({ page, shortGame: game }) => {
  await open(page, game)

  // The splash shows the game's name, and any tap or key skips it.
  await screenIs(page, 'splash')
  await expect(page.getByText('Test Game')).toBeVisible()
  await page.getByRole('button', { name: /Test Game/ }).click()
  await screenIs(page, 'menu')

  // No save yet: New game is the main button and there is no Continue.
  await expect(page.getByRole('heading', { name: 'Test Game' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0)
  await choose(page, 'New game')
  await screenIs(page, 'play')
  await expect(page.getByText('Stars')).toBeVisible()
  // A game not yet stepped has nothing to lose, so Main menu would leave without asking: play one step first.
  await page.waitForFunction(() => window['__automata'].state().tick > 0)

  // Pause, and leaving for the main menu asks first: play since the last save would be lost.
  await pause(page)
  await screenIs(page, 'pause')
  await choose(page, 'Main menu')
  await expect(page.getByRole('heading', { name: 'Leave the game?' })).toBeVisible()
  await choose(page, 'Keep playing')
  await screenIs(page, 'pause')
  await choose(page, 'Resume')
  await screenIs(page, 'play')
  await pause(page)
  await screenIs(page, 'pause')
  await choose(page, 'Main menu')
  await choose(page, 'Leave')
  await screenIs(page, 'menu')

  // Pausing saves nothing (the game saves at its checkpoints), so there is still no Continue. New game, and catch the
  // three stars: a win.
  await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0)
  await choose(page, 'New game')
  await screenIs(page, 'play')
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
  await expect(page.getByRole('heading', { name: 'You did it!' })).toBeVisible()
  await choose(page, 'Main menu')
  await screenIs(page, 'menu')
  // The stars before the last were checkpoints: the Autosave is there, so Continue shows.
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()

  // Standing still runs the time out: a lose, Try again plays again, and Main menu leaves.
  await choose(page, 'New game')
  await screenIs(page, 'play')
  await page.evaluate(() => window['__automata'].feed(null))
  await screenIs(page, 'lose')
  await expect(page.getByRole('heading', { name: 'Out of time' })).toBeVisible()
  await choose(page, 'Try again')
  await screenIs(page, 'play')
  await page.evaluate(() => window['__automata'].send('pause'))
  await screenIs(page, 'pause')
  await choose(page, 'Main menu')
  await choose(page, 'Leave')
  await screenIs(page, 'menu')
})

// A dialog gives its main answer the focus a frame late; until then the page itself has it, and the page's words begin
// with the question's title ("Leave the game?"). Pressing "Leave" in that moment must still reach the Leave button
// (flaky record 2026-12-09-shell-journey-lose-leave).
test('a button is pressed by keys even before the dialog has given out its focus', async ({ page, game }) => {
  test.skip(await page.evaluate(() => 'ontouchstart' in window), 'keys only: a finger needs no focus')
  await open(page, game)
  await page.getByRole('button', { name: /Test Game/ }).click()
  await screenIs(page, 'menu')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  // A step must run, so leaving would lose play and asks first.
  await page.waitForFunction(() => window['__automata'].state().tick > 0)
  await pause(page)
  await screenIs(page, 'pause')
  await choose(page, 'Main menu')
  await page.getByRole('button', { name: 'Leave', exact: true }).waitFor()
  // As in the frame before the dialog's focus lands: nothing on the page has it.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await choose(page, 'Leave')
  await screenIs(page, 'menu')
})

for (const device of ['keyboard', 'gamepad'])
  test(`after a tick failure, Try again has first focus and one press restarts play by ${device}`, async ({
    page,
    game,
  }) => {
    if (device === 'gamepad') await padStandIn(page)
    const press = () => (device === 'gamepad' ? padPress(page, 0) : page.keyboard.press('Enter'))
    await open(page, game, '?throw')
    await press()
    await expect(page.getByRole('button', { name: 'New game' })).toBeFocused()
    await press()
    await screenIs(page, 'play')
    await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused()
    await press()
    await expect(page.getByText('Stars', { exact: true })).toBeVisible()
  })
