// Step 9 criteria 11 and 14: a file that belongs to an episode is read when that episode is played, once, and the
// guessed pick's episode is read quietly on the menu. The test game lists content/level.json as episode one and
// content/level-2.json as episode two.
import type { Page } from '@playwright/test'
import { continueNewest, expect, framed, open, reopened, screenIs, test } from '../lib/fixture.ts'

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
  browserName,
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
  // On a busy device (a slow phone drawing the whole screen) the browser may find no quiet time: the read still
  // comes. Chromium alone can slow its own CPU for a test.
  if (browserName === 'chromium')
    await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 8 })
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

// The edge cases (spec S9-1.6, critic B I2): a slow read shows the loading screen with a tip, a failed read is said
// with its file, and a quiet read on the menu that failed is read again by the press.

/** From the menu of a copy with tips, in the Ultimate Edition, to the win screen of episode one. */
async function toWinOfOne(page: Page, url: string): Promise<void> {
  await open(page, `${url}?edition=ultimate`)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  await winEpisode(page)
  await screenIs(page, 'win')
  await page.evaluate(() => window['__automata'].send('next'))
  await screenIs(page, 'next')
}

test('episode files: a read that takes 2 s shows the loading screen with a tip, then plays', async ({
  page,
  served,
}) => {
  const copy = await framed(served.built, { loadingTips: ['tipEdges', 'tipPause'] }, { start: 'own' })
  await page.route('**/content/level-2.json', async (route) => {
    await new Promise((done) => setTimeout(done, 2000))
    await route.continue()
  })
  await toWinOfOne(page, copy.url)
  await page.evaluate(() => window['__automata'].send('next-episode'))
  await expect(page.locator('.automata-loading .loading')).toBeVisible()
  await expect(page.locator('.automata-loading .tip')).not.toBeEmpty()
  // Play is shown only once episode two has begun, as Continue does: never episode one's end as play.
  expect(await page.evaluate(() => window['__automata'].screen())).toBe('next')
  await expect(page.locator('.automata-loading')).toHaveCount(0, { timeout: 5000 })
  await screenIs(page, 'play')
  expect(await episodeOf(page)).toBe('two')
  await copy.close()
})

test('episode files: a read that fails names the file on the page', async ({ page, served }) => {
  const copy = await framed(served.built, {}, { start: 'own' })
  await page.route('**/content/level-2.json', (route) => route.abort())
  await toWinOfOne(page, copy.url)
  await page.evaluate(() => window['__automata'].send('next-episode'))
  await expect(page.getByText('content/level-2.json').first()).toBeVisible()
  await copy.close()
})

test('episode files: a quiet read that fails after the press is read again by the press', async ({ page, game }) => {
  await open(page, `${game}?edition=ultimate`)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  await winEpisode(page)
  await screenIs(page, 'win')
  await toEpisodeTwo(page)
  // A new page whose first read of episode two, the menu's quiet one, is still on its way at Continue's press and then
  // fails (critic B, R2): the press, which shares it, reads the file again.
  let tries = 0
  const { promise: held, resolve: release } = Promise.withResolvers<void>()
  await page.route('**/content/level-2.json', async (route) => {
    tries += 1
    if (tries > 1) return route.continue()
    await held
    return route.abort()
  })
  await page.reload()
  await reopened(page)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  await expect.poll(() => tries).toBe(1)
  await continueNewest(page)
  await page.locator('.automata-loading').waitFor({ state: 'attached', timeout: 10_000 })
  release()
  await screenIs(page, 'play')
  expect(await episodeOf(page)).toBe('two')
  expect(tries).toBe(2)
})
