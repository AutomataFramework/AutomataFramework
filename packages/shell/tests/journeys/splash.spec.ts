// Step 4, criteria 17 and 18: a splash can hold for a set time before it may be skipped (`skipAfter`), moving on by
// itself at `after`; and when it moves on by itself, Enter on the menu works at once on a device with keys. The clock is
// Playwright's, so the waits are run, never slept.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, framed, open, padStandIn, test } from '../lib/fixture.ts'

type FlowFile = { screens: Record<string, Record<string, unknown>> }

/** Serves the test game with its splash held for 2 s and moving on by itself at 4 s. */
async function timedSplash(page: Page): Promise<void> {
  await page.route('**/screens/flow.json', async (route) => {
    const response = await route.fetch()
    const flow = (await response.json()) as FlowFile
    flow.screens['splash'] = { ...flow.screens['splash'], after: 4000, skipAfter: 2000 }
    await route.fulfill({ response, json: flow })
  })
}

/**
 * Holds the page's clock still from about now on: only `run` moves it, frames included. The page's time goes on while
 * the call travels, so it stops 100 ms ahead, never in the past (which Playwright refuses); every wait here has room.
 */
async function holdClock(page: Page): Promise<void> {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100)
}
const run = (page: Page, ms: number): Promise<void> => page.clock.runFor(ms)
const screen = (page: Page): Promise<string> => page.evaluate(() => window['__automata'].screen())
const touchScreen = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)
const skipWords = (page: Page) => page.locator('.automata-shell .splash .skip')

/** Tries to skip the splash the way this profile does: a tap where there is touch, else a key; `click` adds a click. */
async function trySkip(page: Page, click = false): Promise<void> {
  if (await touchScreen(page)) await page.locator('.automata-shell .splash').tap()
  else await page.keyboard.press('Space')
  await run(page, 50)
  if (click) await page.locator('.automata-shell .splash').click()
  await run(page, 100)
}

test('17: the splash cannot be skipped for 2 s and says nothing of skipping; then it can, and it says so', async ({
  page,
  game,
}) => {
  await timedSplash(page)
  await page.clock.install()
  await open(page, game)
  await holdClock(page)
  expect(await screen(page)).toBe('splash')
  await expect(skipWords(page)).toBeHidden()
  await trySkip(page, true)
  expect(await screen(page)).toBe('splash')
  await expect(skipWords(page)).toBeHidden()

  await run(page, 2000)
  await expect(skipWords(page)).toBeVisible()
  await trySkip(page)
  expect(await screen(page)).toBe('menu')
})

test('17: a pad button does not skip the held splash; after 2 s it does', async ({ page, game }) => {
  await padStandIn(page)
  await timedSplash(page)
  await page.clock.install()
  await open(page, game)
  await holdClock(page)
  const press = async (): Promise<void> => {
    for (const down of [true, false]) {
      // oxlint-disable-next-line no-await-in-loop -- the pad is read once a frame, so each half gets frames of its own
      await page.evaluate((pressed) => {
        const pad = (window as unknown as Record<string, { buttons: { pressed: boolean; value: number }[] }>)['__pad']
        const a = pad?.buttons[0]
        if (a) Object.assign(a, { pressed, value: pressed ? 1 : 0 })
      }, down)
      // oxlint-disable-next-line no-await-in-loop
      await run(page, 100)
    }
  }
  await press()
  expect(await screen(page)).toBe('splash')
  await run(page, 2000)
  await press()
  expect(await screen(page)).toBe('menu')
})

test('17: left alone, the held splash moves on by itself at 4 s, not before', async ({ page, game }) => {
  await timedSplash(page)
  await page.clock.install()
  await open(page, game)
  await holdClock(page)
  await run(page, 3300)
  expect(await screen(page)).toBe('splash')
  await run(page, 800)
  expect(await screen(page)).toBe('menu')
})

test("17: the strip's Skip hint shows only once the splash can be skipped", async ({ page, served }) => {
  const copy = await framed(served.built, { controlsBanner: true }, { start: 'own' })
  const flowPath = join(copy.dir, 'screens/flow.json')
  const flow = JSON.parse(readFileSync(flowPath, 'utf8')) as FlowFile
  flow.screens['splash'] = { ...flow.screens['splash'], after: 4000, skipAfter: 2000 }
  writeFileSync(flowPath, JSON.stringify(flow))
  await page.clock.install()
  await open(page, copy.url)
  await holdClock(page)
  const strip = page.locator('.automata-controls-banner')
  await run(page, 100)
  expect(await screen(page)).toBe('splash')
  await expect(strip).not.toContainText('Skip')
  await run(page, 2000)
  await expect(strip).toContainText('Skip')
  await copy.close()
})

test('18: the splash moves on by itself; on a device with keys Enter then starts the game at once', async ({
  page,
  game,
}) => {
  await page.clock.install()
  await open(page, game)
  await holdClock(page)
  // The test game's own splash: no skipAfter, moving on at 2.8 s.
  await run(page, 3000)
  expect(await screen(page)).toBe('menu')
  await run(page, 100)
  const focused = await page.evaluate(() => ({
    words: document.activeElement?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    ring: document.querySelector('.automata-shell :focus-visible') !== null,
  }))
  if (await touchScreen(page)) {
    // A finger needs no focus, and nothing shows a focus ring.
    expect(focused.ring).toBe(false)
    return
  }
  expect(focused.words).toBe('New game')
  await page.keyboard.press('Enter')
  await run(page, 200)
  expect(await screen(page)).toBe('play')
})
