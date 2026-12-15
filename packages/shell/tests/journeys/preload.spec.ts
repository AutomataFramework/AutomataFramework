// Step 9 criterion 13 (row 9-p b): the menu's likely pick is made ready while the page is quiet, so its press plays on
// the next frames. Counted on the small phone: frames from the press to the first step of play, guessed and not
// guessed, for New game and for Continue. The four numbers are written out for the pull request (a number to read,
// not a gate); the gate is that a guessed pick starts within 2 frames.
import type { Page } from '@playwright/test'
import { expect, open, reopened, screenIs, test } from '../lib/fixture.ts'

/** Waits until the page has been quiet once more after now, then a little: a pick to be made is made. */
const quietAWhile = (page: Page): Promise<void> =>
  page.evaluate(
    () =>
      new Promise<void>((done) => {
        const later = (): number => window.setTimeout(done, 150)
        if (window.requestIdleCallback) window.requestIdleCallback(later)
        else later()
      }),
  )

/** Sends `event` and counts the frames drawn until the game's first step has run. */
const framesToPlay = (page: Page, event: string): Promise<number> =>
  page.evaluate(
    (sent) =>
      new Promise<number>((done) => {
        const automata = window['__automata']
        const from = automata.state().tick
        let frames = 0
        const frame = (): void => {
          frames += 1
          if (automata.state().tick > from || frames > 600) done(frames)
          else requestAnimationFrame(frame)
        }
        automata.send(sent)
        requestAnimationFrame(frame)
      }),
    event,
  )

/** The menu of a fresh page, past the splash. */
async function menu(page: Page, url: string, reload = false): Promise<void> {
  if (reload) {
    await page.reload()
    await reopened(page)
  } else await open(page, url)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
}

test('preload: a guessed pick plays within 2 frames of its press; the four counts are written out', async ({
  page,
  game,
}, info) => {
  // No save: New game is the guess.
  await menu(page, game)
  await quietAWhile(page)
  const newGuessed = await framesToPlay(page, 'new-game')
  await screenIs(page, 'play')
  // Keep a save in Save 1, then a new page: Continue is the guess.
  await page.evaluate(() => window['__automata'].send('pause'))
  await screenIs(page, 'pause')
  await page.evaluate(() => window['__automata'].send('save-slot-1'))
  await menu(page, game, true)
  await quietAWhile(page)
  const continueGuessed = await framesToPlay(page, 'slot-1')
  await screenIs(page, 'play')
  // A new page again, with the save: New game was not the guess.
  await menu(page, game, true)
  await quietAWhile(page)
  const newNotGuessed = await framesToPlay(page, 'new-game')
  // A new page, Continue pressed before the page was ever quiet: nothing was made ready.
  await menu(page, game, true)
  const continueNotGuessed = await framesToPlay(page, 'slot-1')
  const counts = { newGuessed, newNotGuessed, continueGuessed, continueNotGuessed }
  info.annotations.push({ type: 'frames from the press to play', description: JSON.stringify(counts) })
  console.log(`preload frames: ${JSON.stringify(counts)}`)
  expect(newGuessed).toBeLessThanOrEqual(2)
  expect(continueGuessed).toBeLessThanOrEqual(2)
})
