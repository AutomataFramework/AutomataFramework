// Step 8, criterion 8: Game speed for the player. A game that lists the slider (the test game does, under
// Accessibility, Playing) runs at the speed kept, 50% to 100%: the clock of play runs at that pace, the screens keep
// their own, and the state is the same at every speed, so a save and a replay stay exact.
import type { Page } from '@playwright/test'
import {
  type Way,
  changeFile,
  continueNewest,
  expect,
  focusBy,
  keptSettings,
  open,
  openSection,
  ownCopy,
  padPress,
  padStandIn,
  pressBy,
  reopened,
  screenIs,
  test,
} from '../lib/fixture.ts'

/** Keeps the settings in the browser before the game starts, as a visit before this one would have left them. */
const keep = (page: Page, settings: Record<string, unknown>): Promise<unknown> =>
  page.addInitScript((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), settings)

/** Starts a new game from the menu, at the speed kept. */
async function play(page: Page, url: string): Promise<void> {
  await open(page, url)
  await page.evaluate(() => window['__automata'].send('skip'))
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
}

for (const [speed, ticks] of [
  [50, 90],
  [100, 180],
] as const)
  test(`8: at ${speed}%, play runs ${ticks} ticks per 3 s of capped frame time`, async ({ page, served }) => {
    const copy = await ownCopy(served.built)
    try {
      changeFile(copy.dir, 'content/level.json', (level) => ({ ...level, seconds: 120 }))
      await keep(page, { gameSpeed: speed })
      await play(page, copy.url)
      await expect
        .poll(() => page.evaluate(() => (window['__automata'] as unknown as { speed(): number }).speed()))
        .toBe(speed / 100)
      const { moved, owed } = await page.evaluate(
        (rate) =>
          new Promise<{ moved: number; owed: number }>((done) => {
            let from = window['__automata'].state().tick
            let first: number | undefined
            let last = 0
            let counted = 0
            const measure = (time: number): void => {
              const tick = window['__automata'].state().tick
              // Play can appear before the loop steps. Start on its first tick and count at most 100 ms per frame.
              if (first === undefined) {
                if (tick !== from) {
                  first = time
                  from = tick
                }
              } else counted += (Math.min(100, time - last) * rate * 60) / 1000
              last = time
              if (first === undefined || time - first < 3000) requestAnimationFrame(measure)
              else done({ moved: tick - from, owed: counted })
            }
            requestAnimationFrame(measure)
          }),
        speed / 100,
      )
      expect(owed).toBeGreaterThanOrEqual(ticks * 0.5)
      expect(Math.abs(moved - owed)).toBeLessThanOrEqual(2)
    } finally {
      await copy.close()
    }
  })

const ways: Way[] = ['touch', 'keys', 'pad']
for (const way of ways)
  test(`8: by ${way} alone, Game speed is set to 50% under Accessibility, Playing, and reads 50% after a reload`, async ({
    page,
    game,
  }) => {
    await padStandIn(page)
    await open(page, game)
    test.skip(way === 'touch' && !(await page.evaluate(() => 'ontouchstart' in window)), 'no touch screen here')
    await page.evaluate(() => window['__automata'].send('skip'))
    await screenIs(page, 'menu')
    await pressBy(page, way, 'Settings')
    await screenIs(page, 'settings')
    await pressBy(page, way, 'Accessibility')
    await screenIs(page, 'accessibility')
    await openSection(page, 'Playing', way)
    const slider = page.getByRole('slider', { name: 'Game speed' })
    await expect(slider).toHaveValue('100')
    if (way === 'touch') {
      // The lowest end of the slider's track is 50.
      const box = await slider.boundingBox()
      await slider.tap({ position: { x: 4, y: (box?.height ?? 0) / 2 } })
    } else {
      await focusBy(page, way, 'Game speed')
      for (let step = 0; step < 5; step += 1)
        // oxlint-disable-next-line no-await-in-loop -- one step at a time, each let go before the next
        await (way === 'pad' ? padPress(page, 14) : page.keyboard.press('ArrowLeft'))
    }
    await expect.poll(async () => (await keptSettings(page)).gameSpeed).toBe(50)
    await page.reload()
    await reopened(page)
    await page.evaluate(() => window['__automata'].send('skip'))
    await page.evaluate(() => window['__automata'].send('settings'))
    await page.evaluate(() => window['__automata'].send('accessibility'))
    await screenIs(page, 'accessibility')
    await openSection(page, 'Playing')
    await expect(page.locator('.automata-shell .item').filter({ hasText: 'Game speed' })).toContainText('50%')
  })

/** How long the pause card's move takes, read from the page as it comes in. */
async function pauseMove(page: Page): Promise<number> {
  await page.evaluate(() => window['__automata'].send('pause'))
  await screenIs(page, 'pause')
  return page.evaluate(() =>
    Math.max(
      0,
      ...document
        .getAnimations()
        .map((move) => Number((move.effect as KeyframeEffect | null)?.getTiming().duration ?? 0)),
    ),
  )
}

test('8: the pause card comes in as fast at 50% as at 100%', async ({ browser, game }) => {
  const lengths: number[] = []
  for (const speed of [50, 100]) {
    // oxlint-disable-next-line no-await-in-loop -- one speed after the other, each in its own page
    const page = await browser.newPage()
    // oxlint-disable-next-line no-await-in-loop
    await keep(page, { gameSpeed: speed })
    // oxlint-disable-next-line no-await-in-loop
    await play(page, game)
    // oxlint-disable-next-line no-await-in-loop
    lengths.push(await pauseMove(page))
    // oxlint-disable-next-line no-await-in-loop
    await page.close()
  }
  expect(lengths[0]).toBeGreaterThan(0)
  expect(lengths[0]).toBe(lengths[1])
})

test('8: the same inputs give the same state at 50% as at 100%, and a save made at 50% loads at 100% the same', async ({
  browser,
  served,
}) => {
  test.setTimeout(90_000)
  // Five seconds on the clock: standing still, the round is lost at tick 300 and stops there.
  const copy = await ownCopy(served.built)
  changeFile(copy.dir, 'content/level.json', (level) => ({ ...level, seconds: 5 }))
  try {
    const ends: string[] = []
    const loaded: (string | null)[] = []
    for (const speed of [50, 100]) {
      // oxlint-disable-next-line no-await-in-loop -- one speed after the other, each in its own page
      const page = await browser.newPage()
      // oxlint-disable-next-line no-await-in-loop
      await keep(page, { gameSpeed: speed })
      // A new game's seed is the time it starts: the same time for both, so the same inputs give the same state.
      // oxlint-disable-next-line no-await-in-loop
      await page.clock.setFixedTime(new Date('2026-12-09T12:00:00Z'))
      // oxlint-disable-next-line no-await-in-loop
      await open(page, copy.url)
      // The inputs are fed from the new game's first tick: sent in the same turn as the new game.
      // oxlint-disable-next-line no-await-in-loop
      await page.evaluate(() => {
        window['__automata'].send('skip')
        window['__automata'].send('new-game')
        window['__automata'].feedRuns([
          [40, [{ down: [], sticks: {} }]],
          [400, [{ down: ['pointer'], sticks: { pointer: [300, 160] } }]],
        ])
      })
      // oxlint-disable-next-line no-await-in-loop
      await screenIs(page, 'lose')
      // oxlint-disable-next-line no-await-in-loop
      ends.push(await page.evaluate(() => window['__automata'].hash()))
      // The first star was a checkpoint: the autosave is from this speed. Loaded at 100%, it is the same state.
      // oxlint-disable-next-line no-await-in-loop
      await page.evaluate(() => {
        const kept = JSON.parse(localStorage.getItem('automata:test-game:settings') ?? '{}') as object
        localStorage.setItem('automata:test-game:settings', JSON.stringify({ ...kept, gameSpeed: 100 }))
      })
      // oxlint-disable-next-line no-await-in-loop
      await page.evaluate(() => window['__automata'].send('main-menu'))
      // oxlint-disable-next-line no-await-in-loop
      await screenIs(page, 'menu')
      // oxlint-disable-next-line no-await-in-loop
      await continueNewest(page)
      // oxlint-disable-next-line no-await-in-loop
      await screenIs(page, 'play')
      // oxlint-disable-next-line no-await-in-loop
      loaded.push(await page.evaluate(() => window['__automata'].loaded))
      // oxlint-disable-next-line no-await-in-loop
      await page.close()
    }
    expect(ends[0]).toBe(ends[1])
    expect(loaded[0]).not.toBeNull()
    expect(loaded[0]).toBe(loaded[1])
  } finally {
    await copy.close()
  }
})

test('8: a game that lists no Game speed slider runs at 100% whatever is kept', async ({ page, served }) => {
  const copy = await ownCopy(served.built)
  // The test game's screens without the slider row, wherever it sits.
  changeFile(copy.dir, 'screens/access.json', (screen) => {
    const drop = (items: Record<string, unknown>[]): Record<string, unknown>[] =>
      items
        .filter((item) => item['setting'] !== 'gameSpeed')
        .map((item) => (Array.isArray(item['items']) ? Object.assign(item, { items: drop(item['items']) }) : item))
    return { ...screen, items: drop(screen['items'] as Record<string, unknown>[]) }
  })
  try {
    await keep(page, { gameSpeed: 50 })
    await play(page, copy.url)
    expect(await page.evaluate(() => (window['__automata'] as unknown as { speed(): number }).speed())).toBe(1)
  } finally {
    await copy.close()
  }
})
