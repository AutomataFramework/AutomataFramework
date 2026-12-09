// Step 7, menus that help (row 7-q): a screen remembers where you were when Back brings you to it (criterion 9), the
// mouse arrow gets out of the way in play (10), and play pauses when the window is left on a computer (11).
import type { Page } from '@playwright/test'
import {
  backBy,
  choose,
  expect,
  framed,
  open,
  padPress,
  padStandIn,
  pause,
  pressBy,
  screenIs,
  test,
} from '../lib/fixture.ts'

/** The name of the part that has the focus, as a person reads it. */
const focused = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const e = document.activeElement
    return (e?.getAttribute('aria-label') ?? e?.textContent ?? '').replace(/\s+/g, ' ').trim()
  })

/** Waits a frame or two for the screen's focus, then reads it. */
async function focusIs(page: Page, name: RegExp): Promise<void> {
  await expect.poll(() => focused(page)).toMatch(name)
}

for (const way of ['keys', 'pad'] as const) {
  test(`Back to a screen puts the focus where you were, by ${way}`, async ({ page, game }, info) => {
    test.skip(
      info.project.name === 'small-phone',
      'a finger takes no focus; keys and a pad are a computer and a tablet',
    )
    if (way === 'pad') await padStandIn(page)
    await open(page, game)
    await screenIs(page, 'splash')
    await (way === 'pad' ? padPress(page, 0) : page.keyboard.press('Enter'))
    await screenIs(page, 'menu')
    await pressBy(page, way, 'Settings')
    await screenIs(page, 'settings')
    await pressBy(page, way, 'Controls')
    await screenIs(page, 'controls')
    await backBy(page, way)
    await screenIs(page, 'settings')
    await focusIs(page, /^Controls/)

    // Two levels deep: each screen gives back its own place.
    await pressBy(page, way, 'Accessibility')
    await screenIs(page, 'accessibility')
    await pressBy(page, way, 'Colours')
    await screenIs(page, 'colours')
    await backBy(page, way)
    await screenIs(page, 'accessibility')
    await focusIs(page, /^Colours/)
    await backBy(page, way)
    await screenIs(page, 'settings')
    await focusIs(page, /^Accessibility/)

    // A screen reached forward starts on its first part, even one that kept a place before.
    await backBy(page, way)
    await screenIs(page, 'menu')
    await focusIs(page, /^Settings/)
    await pressBy(page, way, 'Settings')
    await screenIs(page, 'settings')
    await focusIs(page, /^Language/)
  })
}

test('pause opened fresh from play starts on its first part', async ({ page, game }, info) => {
  test.skip(info.project.name === 'small-phone', 'a finger takes no focus')
  await open(page, game)
  await screenIs(page, 'splash')
  await page.keyboard.press('Enter')
  await screenIs(page, 'menu')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  await page.keyboard.press('Escape')
  await screenIs(page, 'pause')
  await pressBy(page, 'keys', 'Settings')
  await screenIs(page, 'settings')
  await backBy(page, 'keys')
  await screenIs(page, 'pause')
  await focusIs(page, /^Settings/)
  await backBy(page, 'keys')
  await screenIs(page, 'play')
  await page.keyboard.press('Escape')
  await screenIs(page, 'pause')
  await focusIs(page, /^Resume/)
})

/** The computed `cursor` over the game's picture. */
const cursor = (page: Page): Promise<string> =>
  page.evaluate(() => getComputedStyle(document.querySelector('canvas') as HTMLCanvasElement).cursor)

test('in play the mouse arrow hides after a key or a still mouse, and shows when it moves', async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name !== 'computer', 'the mouse arrow is a computer’s')
  await open(page, game)
  await screenIs(page, 'splash')
  await page.keyboard.press('Enter')
  await screenIs(page, 'menu')
  expect(await cursor(page)).not.toBe('none')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => cursor(page)).toBe('none')

  const box = await page.locator('canvas').boundingBox()
  if (!box) throw new Error('the game has no picture')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await expect.poll(() => cursor(page)).not.toBe('none')
  const moved = Date.now()
  // Waited for, never slept: the arrow goes 3 s after the mouse stopped, not sooner.
  await page.waitForFunction(() => getComputedStyle(document.querySelector('canvas') as Element).cursor === 'none', {
    timeout: 6000,
  })
  expect(Date.now() - moved).toBeGreaterThanOrEqual(2900)

  await pause(page)
  await screenIs(page, 'pause')
  await expect.poll(() => cursor(page)).not.toBe('none')
})

const tick = (page: Page): Promise<number> => page.evaluate(() => window['__automata'].state().tick)
const saves = (page: Page): Promise<string> =>
  page.evaluate(() =>
    JSON.stringify(
      Object.keys(localStorage)
        .filter((key) => key.includes('save'))
        .toSorted()
        .map((key) => [key, localStorage.getItem(key)]),
    ),
  )
const leaveWindow = (page: Page): Promise<void> => page.evaluate(() => void window.dispatchEvent(new Event('blur')))

/** Plays from the menu until the game's tick has moved on. */
async function playing(page: Page, game: string): Promise<void> {
  await open(page, game)
  await screenIs(page, 'splash')
  await page.keyboard.press('Enter')
  await screenIs(page, 'menu')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  const first = await tick(page)
  await expect.poll(() => tick(page)).toBeGreaterThan(first)
}

test('on a computer, leaving the window pauses play and saves nothing', async ({ page, game }, info) => {
  test.skip(info.project.name !== 'computer', 'a window left is a computer’s; on touch a hidden page pauses')
  await playing(page, game)
  const kept = await saves(page)
  await leaveWindow(page)
  await screenIs(page, 'pause')
  const stopped = await tick(page)
  await page.waitForTimeout(500)
  expect(await tick(page)).toBe(stopped)
  await page.waitForTimeout(2500)
  expect(await tick(page)).toBe(stopped)
  expect(await screenIs(page, 'pause')).toBeUndefined()
  expect(await saves(page)).toBe(kept)
})

test('a game that turns it off in its page file goes on playing', async ({ page, served }, info) => {
  test.skip(info.project.name !== 'computer', 'a window left is a computer’s')
  const copy = await framed(served.built, { pauseWhenAway: false }, { start: 'own' })
  try {
    await playing(page, copy.url)
    await leaveWindow(page)
    const went = await tick(page)
    await expect.poll(() => tick(page)).toBeGreaterThan(went)
    expect(await page.evaluate(() => window['__automata'].screen())).toBe('play')
  } finally {
    await copy.close()
  }
})

test('on a small phone, leaving the window changes nothing', async ({ page, game }, info) => {
  test.skip(info.project.name !== 'small-phone', 'the touch side of criterion 11')
  await open(page, game)
  await screenIs(page, 'splash')
  await page.getByRole('button', { name: /Test Game/ }).tap()
  await screenIs(page, 'menu')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  await leaveWindow(page)
  const went = await tick(page)
  await expect.poll(() => tick(page)).toBeGreaterThan(went)
  expect(await page.evaluate(() => window['__automata'].screen())).toBe('play')
})
