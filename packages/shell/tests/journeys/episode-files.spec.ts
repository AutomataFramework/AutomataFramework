// Step 9 criteria 11 and 14: a file that belongs to an episode is read when that episode is played, once, and the
// guessed pick's episode is read quietly on the menu. The test game lists content/level.json as episode one and
// content/level-2.json as episode two.
import type { Page } from '@playwright/test'
import { continueNewest, expect, open, reopened, screenIs, test } from '../lib/fixture.ts'

/** Counts the requests for episode two's level from now on. */
function countLevelTwo(page: Page): () => number {
  let count = 0
  page.on('request', (request) => void (request.url().endsWith('/content/level-2.json') && (count += 1)))
  return () => count
}

/** Notes, on the page, whether a loading screen is put up from now on. */
const watchLoading = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const marks = window as unknown as { sawLoading: boolean }
    marks.sawLoading = false
    new MutationObserver(() => {
      if (document.querySelector('.automata-loading')) marks.sawLoading = true
    }).observe(document.body, { childList: true, subtree: true })
  })
/** The episode being played. */
const episodeOf = (page: Page): Promise<string> =>
  page.evaluate(() => (window['__automata'].state().game as unknown as { episode: string }).episode)
const sawLoading = (page: Page): Promise<boolean> =>
  page.evaluate(() => (window as unknown as { sawLoading?: boolean }).sawLoading === true)

/** Ends the episode being played as won, by the flow's own event: the stars are not this journey's subject. */
const winEpisode = (page: Page): Promise<void> => page.evaluate(() => window['__automata'].send('win'))

/** From the win screen of episode one, through the next-episode screen, into episode two's play. */
async function toEpisodeTwo(page: Page): Promise<void> {
  await page.evaluate(() => window['__automata'].send('next'))
  await screenIs(page, 'next')
  await page.evaluate(() => window['__automata'].send('next-episode'))
  await screenIs(page, 'play')
  await expect.poll(() => episodeOf(page)).toBe('two')
}

test('episode files: level-2.json is fetched only when episode two is played, then never again', async ({
  page,
  game,
}) => {
  const levelTwo = countLevelTwo(page)
  await open(page, `${game}?edition=ultimate`)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  await watchLoading(page)
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  // With no save, New game's episode (one) was read before the menu: no loading screen, and nothing of episode two.
  expect(await sawLoading(page)).toBe(false)
  expect(levelTwo()).toBe(0)
  await winEpisode(page)
  await screenIs(page, 'win')
  await toEpisodeTwo(page)
  expect(levelTwo()).toBe(1)
  // Playing episode two again (Main menu, then Continue from where it began) reads nothing more.
  await winEpisode(page)
  await screenIs(page, 'win')
  // The win here is the flow's alone, so the game is not won and Main menu asks first: leave.
  await page.evaluate(() => window['__automata'].send('main-menu'))
  await page.evaluate(() => window['__automata'].send('ask-yes'))
  await screenIs(page, 'menu')
  await continueNewest(page)
  await screenIs(page, 'play')
  expect(await episodeOf(page)).toBe('two')
  expect(levelTwo()).toBe(1)
})

test('episode files: with a save in episode two, the menu reads level-2.json before Continue, which shows no loading screen', async ({
  page,
  game,
}) => {
  await open(page, `${game}?edition=ultimate`)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  await winEpisode(page)
  await screenIs(page, 'win')
  await toEpisodeTwo(page)

  // A new page: episode one is read before the menu; two is read quietly once the menu shows.
  const levelTwo = countLevelTwo(page)
  await page.reload()
  await reopened(page)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  await expect.poll(levelTwo).toBe(1)
  await watchLoading(page)
  await continueNewest(page)
  await screenIs(page, 'play')
  expect(await episodeOf(page)).toBe('two')
  expect(await sawLoading(page)).toBe(false)
  expect(levelTwo()).toBe(1)
})
