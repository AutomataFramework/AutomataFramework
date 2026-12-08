// Episodes and editions in the test game: a win leads to the next-episode screen, the Ultimate Edition plays episode
// two with the stars of episode one carried in, the Standard Edition says episode two is not in it, episode three is
// coming soon, and the carry stays with its save through a reload, Continue and Try again. Each by touch, keys and a pad.
import type { Page } from '@playwright/test'
import {
  type Way,
  continueNewest,
  expect,
  open,
  padStandIn,
  pressBy,
  reopened,
  screenIs,
  test,
  walkTo,
} from '../lib/fixture.ts'

type Played = { episode: string; carried: number; score: number }
const played = (page: Page): Promise<Played> =>
  page.evaluate(() => window['__automata'].state().game as unknown as Played)

/** Catches every star at these points, one after another, until the game is won. */
async function catchAll(page: Page, stars: [number, number][]): Promise<void> {
  // oxlint-disable no-await-in-loop -- the stars are caught one after another
  for (const [index, [x, y]] of stars.entries()) {
    await walkTo(page, x, y)
    await page.waitForFunction(
      (n) => window['__automata'].state().game.score >= n || window['__automata'].state().outcome !== null,
      index + 1,
    )
  }
  // oxlint-enable no-await-in-loop
  await page.evaluate(() => window['__automata'].feed(null))
  await screenIs(page, 'win')
}
const episodeOne: [number, number][] = [
  [300, 160],
  [420, 250],
  [520, 90],
]
const episodeTwo: [number, number][] = [
  [200, 100],
  [460, 280],
]

/** Opens the game in an edition, past the splash, and starts a new game from the menu. */
async function newGame(page: Page, way: Way, url: string): Promise<void> {
  if (way === 'pad') await padStandIn(page)
  await open(page, url)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  await pressBy(page, way, 'New game')
  await screenIs(page, 'play')
}
const ways: Way[] = ['touch', 'keys', 'pad']

for (const way of ways) {
  test(`episodes: by ${way}, episode two starts with the stars of episode one, and keeps them through a reload`, async ({
    page,
    game,
  }) => {
    await newGame(page, way, `${game}?edition=ultimate`)
    expect(await played(page)).toMatchObject({ episode: 'one', carried: 0 })
    await catchAll(page, episodeOne)
    await pressBy(page, way, 'Next episode')
    await screenIs(page, 'next')
    await expect(page.getByRole('heading', { name: 'Episode finished!' })).toBeVisible()
    await expect(page.getByText('Episode 2: More stars')).toBeVisible()
    await pressBy(page, way, 'Play next episode')
    await screenIs(page, 'play')
    expect(await played(page)).toMatchObject({ episode: 'two', carried: 3, score: 0 })

    // The next episode was saved as it began: a reload and Continue come back to it, with its carry.
    await page.reload()
    await reopened(page)
    await page.evaluate(() => window['__automata'].send('skip'))
    await screenIs(page, 'menu')
    await continueNewest(page)
    await screenIs(page, 'play')
    expect(await played(page)).toMatchObject({ episode: 'two', carried: 3 })

    // Running out of time in episode two, Try again plays episode two again, with the same carry.
    await page.evaluate(() => window['__automata'].feed(null))
    await screenIs(page, 'lose')
    await pressBy(page, way, 'Try again')
    await screenIs(page, 'play')
    expect(await played(page)).toMatchObject({ episode: 'two', carried: 3, score: 0 })

    // Winning episode two: episode three is coming soon, so Main menu is the one thing to press.
    await catchAll(page, episodeTwo)
    await pressBy(page, way, 'Next episode')
    await screenIs(page, 'next')
    await expect(page.getByText('Episode 3: The last stars')).toBeVisible()
    await expect(page.getByText('Coming soon. Check back later!')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Play next episode' })).toHaveCount(0)
    await pressBy(page, way, 'Main menu')
    await screenIs(page, 'menu')
  })
}

test('episodes: in the Standard Edition, episode two is not in your edition and cannot be played', async ({
  page,
  game,
}) => {
  await newGame(page, 'touch', game)
  await catchAll(page, episodeOne)
  await pressBy(page, 'touch', 'Next episode')
  await screenIs(page, 'next')
  await expect(page.getByText('Episode 2: More stars')).toBeVisible()
  await expect(page.getByText("This episode isn't in your edition of the game.")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play next episode' })).toHaveCount(0)
  // Even sent by hand, the next episode does not start.
  await page.evaluate(() => window['__automata'].send('next-episode'))
  await screenIs(page, 'next')
  await expect(page.locator('button.item.primary')).toHaveText(/Main menu/)
})

test('episodes: a build that names an edition the game does not have says so, and no game starts', async ({
  page,
  game,
}) => {
  await page.goto(`${game}?edition=deluxe`)
  await expect(page.getByRole('alert')).toContainText('There is no edition "deluxe" in the episodes file.')
  expect(await page.evaluate(() => window['__automata'].ready)).toBe(false)
})

test('episodes: a save from a newer version of the game is not played or written over, and says why', async ({
  page,
  game,
}) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('newer-put') !== null) return
    localStorage.setItem('newer-put', '1')
    const state = { tick: 1, seed: 1, players: [{ id: 0 }], outcome: null, physics: null, game: {} }
    const file = { format: 1, id: 'test-game-1', game: 'test-game', savedAt: 1, tick: 1, state, version: 99 }
    localStorage.setItem('automata:test-game:save:1', JSON.stringify(file))
  })
  await open(page, game)
  const kept = await page.evaluate(() => localStorage.getItem('automata:test-game:save:1'))
  await page.evaluate(() => {
    const a = window['__automata']
    a.send('skip')
    a.send('continue')
  })
  await screenIs(page, 'saves')
  await page.evaluate(() => window['__automata'].send('slot-1'))
  await expect(page.getByRole('alert')).toHaveText(
    'This save is from a newer version of the game. Update the game, then try again.',
  )
  await screenIs(page, 'saves')
  await expect(page.getByText('From a newer version of the game', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('automata:test-game:save:1'))).toBe(kept)

  // A new game takes no slot and a pause writes nothing (D6), so the newer save stays as it was; on "Save your game"
  // its card cannot be pressed, and Save 2 beside it takes the player's save.
  await page.evaluate(() => {
    const a = window['__automata']
    a.send('back')
  })
  await screenIs(page, 'menu')
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  await page.evaluate(() => window['__automata'].send('pause'))
  await screenIs(page, 'pause')
  await page.evaluate(() => window['__automata'].send('save'))
  await screenIs(page, 'save')
  await expect(page.locator('.automata-shell button.item.save').filter({ hasText: /^\s*Save 1\b/ })).toBeDisabled()
  await page.evaluate(() => window['__automata'].send('save-slot-1'))
  await page.evaluate(() => window['__automata'].send('save-slot-2'))
  await expect.poll(() => page.evaluate(() => localStorage.getItem('automata:test-game:save:2'))).toContain('"tick"')
  expect(await page.evaluate(() => localStorage.getItem('automata:test-game:save:1'))).toBe(kept)
  expect(await page.evaluate(() => localStorage.getItem('automata:test-game:save:auto'))).toBeNull()
})
