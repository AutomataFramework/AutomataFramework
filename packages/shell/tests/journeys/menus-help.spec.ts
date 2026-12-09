// Step 7, menus that help (row 7-q): a screen remembers where you were when Back brings you to it (criterion 9), the
// mouse arrow gets out of the way in play (10), and play pauses when the window is left on a computer (11).
import type { Page } from '@playwright/test'
import {
  backBy,
  choose,
  expect,
  framed,
  open,
  openSection,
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
    await openSection(page, 'Seeing', way)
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

// Critic C, round 1, C1: in the Examples' short box (640 by 360, the game's box about 212 px) at the biggest text size, a
// part given back lower in a long list is scrolled into view, whole and clear of the list's bottom fade.
test('a part given back in a short box at the biggest text size is whole and clear of the fade', async ({
  page,
  served,
}, info) => {
  test.skip(info.project.name !== 'computer', 'keys in the short box')
  await page.setViewportSize({ width: 640, height: 360 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'automata:test-game:settings',
      JSON.stringify({ textSize: 2, languagePicked: true, flashSeen: true }),
    ),
  )
  const copy = await framed(served.built, { topBar: {}, controlsBanner: true }, { start: 'own' })
  try {
    await open(page, copy.url)
    await page.keyboard.press('Enter')
    await screenIs(page, 'menu')
    await pressBy(page, 'keys', 'Settings')
    await pressBy(page, 'keys', 'Accessibility')
    await openSection(page, 'Seeing', 'keys')
    await pressBy(page, 'keys', 'Colours')
    await screenIs(page, 'colours')
    await backBy(page, 'keys')
    await screenIs(page, 'accessibility')
    await focusIs(page, /^Colours/)
    const place = await page.evaluate(() => {
      const part = document.activeElement as HTMLElement
      const list = part.closest('.items') as HTMLElement
      // The bottom fade shows only while more of the list is hidden below.
      const more = list.scrollHeight - list.clientHeight - list.scrollTop > 6
      const fade = more ? 2.2 * Number.parseFloat(getComputedStyle(list).fontSize) : 0
      return { part: part.getBoundingClientRect().toJSON(), list: list.getBoundingClientRect().toJSON(), fade }
    })
    expect(place.part.top).toBeGreaterThanOrEqual(place.list.top - 1)
    expect(place.part.bottom).toBeLessThanOrEqual(place.list.bottom - place.fade + 1)
  } finally {
    await copy.close()
  }
})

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

  // Critic C, round 1, C3: the mouse used on the pause screen is the mouse in use: Resume clicked brings the arrow back.
  await page.waitForTimeout(3200)
  await page.getByRole('button', { name: 'Resume', exact: true }).click()
  await screenIs(page, 'play')
  await page.waitForTimeout(100)
  expect(await cursor(page)).not.toBe('none')
})

// Critic C, round 1, C2: a pad pressed after the mouse moved hides the arrow at once, as a key does.
test('a pad press after a mouse move hides the arrow at once', async ({ page, game }, info) => {
  test.skip(info.project.name !== 'computer', 'the mouse arrow is a computer’s')
  await padStandIn(page)
  await open(page, game)
  await screenIs(page, 'splash')
  await page.keyboard.press('Enter')
  await screenIs(page, 'menu')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  const box = await page.locator('canvas').boundingBox()
  if (!box) throw new Error('the game has no picture')
  await padPress(page, 0)
  await expect.poll(() => cursor(page)).toBe('none')
  await page.mouse.move(box.x + 40, box.y + 40)
  await page.mouse.move(box.x + 60, box.y + 50)
  await expect.poll(() => cursor(page)).not.toBe('none')
  await padPress(page, 0)
  await expect.poll(() => cursor(page), { timeout: 1000 }).toBe('none')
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

test('on a touch screen, leaving the window changes nothing, even after a mouse was used', async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name === 'computer', 'the touch side of criterion 11')
  await open(page, game)
  await screenIs(page, 'splash')
  await page.getByRole('button', { name: /Test Game/ }).tap()
  await screenIs(page, 'menu')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  // A mouse on an iPad (or a test that holds the picture with one) makes the device in use a mouse; the screen still
  // has touch.
  // Past the 800 ms in which device.ts takes a mouse after a touch as made up by the browser, so the mouse counts.
  await page.waitForTimeout(900)
  await page.mouse.move(40, 40)
  await page.mouse.move(60, 60)
  await leaveWindow(page)
  const went = await tick(page)
  await expect.poll(() => tick(page)).toBeGreaterThan(went)
  expect(await page.evaluate(() => window['__automata'].screen())).toBe('play')
})
