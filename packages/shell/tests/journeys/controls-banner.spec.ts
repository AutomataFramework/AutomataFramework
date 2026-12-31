// The controls banner: a game shown on a web page can ask, in its `page` file, for a strip under it with the controls
// for the device in the player's hands and the screen they are on: a carousel, one slide per way to play.
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { ratio, toRgb } from '../lib/contrast.ts'
import type { Locator, Page } from '@playwright/test'
import {
  answerStartup,
  expect,
  focusBy,
  framed,
  frames,
  keptSettings,
  openSection,
  padPress,
  padStandIn,
  players,
  screenIs,
  stickPush,
  test,
  unplug,
} from '../lib/fixture.ts'
import { setRoundSeconds } from '../lib/test-game.ts'

// The Controls screen is a region named "Controls" too.
const strip = (page: Page): Locator =>
  page.getByRole('region', { name: /^(Controls|Controles)$/ }).and(page.locator('.automata-controls-banner'))
const slideNow = (page: Page): Promise<string | null> => strip(page).getAttribute('data-slide')
const deviceNow = (page: Page): Promise<string | null> => strip(page).getAttribute('data-device')

async function opened(page: Page, url: string, query = ''): Promise<void> {
  await page.goto(`${url}${query}`)
  await page.waitForFunction(() => window['__automata']?.ready === true, undefined, { timeout: 20_000 })
  await answerStartup(page)
}

/** Looks at the strip about 0.5 s and 3.5 s after an input (owner, 2026-12-02): it shows `slide` both times. */
async function slideAfter(page: Page, slide: string): Promise<void> {
  const start = Date.now()
  await page.waitForTimeout(500)
  expect(await slideNow(page)).toBe(slide)
  await page.waitForTimeout(Math.max(0, 3500 - (Date.now() - start)))
  expect(await slideNow(page)).toBe(slide)
}

type Box = { x: number; y: number; width: number; height: number }
const overlap = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1
const boxes = (all: Locator): Promise<Box[]> =>
  all.evaluateAll((parts) =>
    parts.map((part) => {
      const { x, y, width, height } = part.getBoundingClientRect()
      return { x, y, width, height }
    }),
  )

/** A pointer event made by hand on the canvas, as a finger or a pen gives one. */
const touchOn = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const canvas = document.querySelector('canvas') as HTMLCanvasElement
    const { x, y } = canvas.getBoundingClientRect()
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true, clientX: x + 20, clientY: y + 20 }),
    )
    canvas.dispatchEvent(
      new PointerEvent('pointerup', { pointerType: 'touch', bubbles: true, clientX: x + 20, clientY: y + 20 }),
    )
  })

const hintText = (page: Page, slide: string): Promise<string> =>
  strip(page)
    .locator(`.slide:nth-child(${['touch', 'pad', 'desk'].indexOf(slide) + 1}) .line`)
    .evaluate((line) => (line as HTMLElement).innerText.replace(/\s+/g, ' ').trim())

const top = { controlsBanner: true, topBar: {} }

/** The floating bar's words (step 7, criterion 12), read as a person reads them. */
const floating = (page: Page): Locator => page.locator('.automata-floating-hint')
const floatingText = (page: Page): Promise<string> =>
  floating(page).evaluate((bar) => (bar as HTMLElement).innerText.replace(/\s+/g, ' ').trim())
const desktopOnly = (name: string): boolean => name !== 'computer'

test('1, 5: asked for, the strip shows under the game on the slide of the device in use', async ({
  page,
  served,
}, info) => {
  const copy = await framed(served.built, top)
  try {
    await opened(page, copy.url)
    await expect(strip(page)).toBeVisible()
    expect(await slideNow(page)).toBe(info.project.name === 'computer' ? 'desk' : 'touch')
    await expect(strip(page).locator('.slide[inert]')).toHaveCount(2)
    await expect(strip(page).locator('.slide:not([inert])')).toBeInViewport({ ratio: 1 })
    await expect(strip(page).getByRole('group', { name: 'Touch', includeHidden: true })).toHaveCount(1)
    await expect(strip(page).getByRole('group', { name: 'Gamepad', includeHidden: true })).toHaveCount(1)
    await expect(strip(page).getByRole('group', { name: 'Keyboard and mouse', includeHidden: true })).toHaveCount(1)
  } finally {
    await copy.close()
  }
})

test('1: not asked for, there is no strip and the game has the whole page', async ({ page, served }) => {
  const copy = await framed(served.built, { topBar: {} })
  try {
    await opened(page, copy.url)
    await expect(strip(page)).toHaveCount(0)
    const bottom = await page.evaluate(
      () => (document.body.firstElementChild as HTMLElement).getBoundingClientRect().bottom,
    )
    expect(bottom).toBe(page.viewportSize()?.height)
  } finally {
    await copy.close()
  }
})

test('1: a game played in a part of the page has its strip in that part, under the game', async ({ page, served }) => {
  const copy = await framed(served.built, { controlsBanner: true })
  try {
    await opened(page, copy.url, '?inside')
    const part = await page.locator('body > div').first().boundingBox()
    const band = await strip(page).boundingBox()
    const canvas = await page.locator('canvas').boundingBox()
    if (!part || !band || !canvas) throw new Error('the part, the strip and the canvas should all show')
    expect(Math.round(band.y + band.height)).toBe(Math.round(part.y + part.height))
    expect(band.x).toBe(part.x)
    expect(canvas.y + canvas.height).toBeLessThanOrEqual(band.y + 1)
  } finally {
    await copy.close()
  }
})

test('10c-strip: a game that says where the strip goes has it there, under its pane, and keeps its whole part', async ({
  page,
  served,
}) => {
  const copy = await framed(served.built, { controlsBanner: true })
  try {
    await opened(page, copy.url, '?inside&strip')
    const [part, pane, place] = await boxes(page.locator('body > div'))
    const band = await strip(page).boundingBox()
    const game = await page.locator('[data-automata="box"]').boundingBox()
    if (!part || !pane || !place || !band || !game)
      throw new Error('the part, the pane, the strip and the game should show')
    // The strip is in the place the game named, under the pane, and nothing of it is left in the game's part.
    await expect(page.locator('body > div:nth-child(3) .automata-controls-banner')).toHaveCount(1)
    await expect(page.locator('body > div:first-child .automata-controls-banner')).toHaveCount(0)
    expect(band.y).toBeGreaterThanOrEqual(pane.y + pane.height - 1)
    expect(pane.y).toBeGreaterThanOrEqual(part.y + part.height - 1)
    expect(band.height).toBe((await slideNow(page)) === 'touch' ? 34 : 96)
    // The game is not lifted: its box fills its part to the bottom.
    expect(game).toEqual({ x: part.x, y: part.y, width: part.width, height: part.height })
    expect(place.height).toBe(band.height)
  } finally {
    await copy.close()
  }
})

test('10c-strip-full: Full screen in the bar takes a strip placed outside the game, so it stays in view', async ({
  page,
  served,
}, info) => {
  test.skip(info.project.name !== 'computer', 'full screen for a page part is a computer browser journey')
  const copy = await framed(served.built, { controlsBanner: true, topBar: { source: 'https://example.com' } })
  try {
    await opened(page, copy.url, '?inside&strip')
    await page.getByRole('banner').getByRole('button', { name: 'Full screen' }).click()
    await page.waitForFunction(() => document.fullscreenElement !== null)
    const holds = await page.evaluate(() => {
      const full = document.fullscreenElement as Element
      const parts = ['[data-automata="box"]', '.automata-controls-banner', '.pane']
      return parts.map((part) => full.contains(document.querySelector(part)))
    })
    expect(holds).toEqual([true, true, true])
    await expect(strip(page)).toBeVisible()
    // Without a place for the strip, the bar's Full screen still takes the game's own part, as before.
    await page.getByRole('banner').getByRole('button', { name: 'Leave full screen' }).click()
    await page.waitForFunction(() => document.fullscreenElement === null)
    await opened(page, copy.url, '?inside')
    await page.getByRole('banner').getByRole('button', { name: 'Full screen' }).click()
    await page.waitForFunction(() => document.fullscreenElement !== null)
    expect(await page.evaluate(() => document.fullscreenElement === document.querySelector('body > div'))).toBe(true)
  } finally {
    await copy.close()
  }
})

test('2, 3: under the game and never over it, at a height set by the slide and width', async ({ page, served }) => {
  const copy = await framed(served.built, top)
  try {
    await opened(page, copy.url)
    const width = page.viewportSize()?.width ?? 0
    const band = await strip(page).boundingBox()
    const canvas = await page.locator('canvas').boundingBox()
    const bar = await page.getByRole('banner').boundingBox()
    if (!band || !canvas || !bar) throw new Error('the strip, the canvas and the bar should all show')
    const touch = (await slideNow(page)) === 'touch'
    const fullHeight = width >= 720 ? 64 : 96
    expect(band.height).toBe(touch ? 34 : fullHeight)
    expect(band.y).toBeGreaterThanOrEqual(canvas.y + canvas.height - 1)
    expect(bar.y + bar.height).toBeLessThanOrEqual(canvas.y + 1)
    const others = [
      ...(await boxes(page.locator('.automata-shell .hud .chip, .automata-shell .touch .pad'))),
      ...(await boxes(page.locator('.automata-top-bar button, .automata-top-bar a'))),
    ]
    for (const part of await boxes(strip(page).locator('button, .slide'))) {
      for (const other of others) expect(overlap(part, other)).toBe(false)
    }

    if (touch) await swipeNext(page)
    else await strip(page).getByRole('button', { name: 'Previous' }).dispatchEvent('click')
    await expect(strip(page)).toHaveAttribute('data-slide', 'pad')
    await expect(strip(page)).toHaveCSS('height', fullHeight + 'px')
    await frames(page, 3)
    const resized = await page.locator('canvas').boundingBox()
    if (!touch) expect(resized).toEqual(canvas)
    await page.evaluate(() => window['__automata'].send('pause'))
    await page.evaluate(() => window['__automata'].send('settings'))
    await page.evaluate(() => window['__automata'].send('language'))
    // Picked without a mouse: on the phone a mouse click is the mouse in use, which rightly hides the touch controls.
    await page.getByRole('radio', { name: 'Español' }).dispatchEvent('click')
    await expect(strip(page)).toHaveAttribute('aria-label', 'Controles')
    expect((await strip(page).boundingBox())?.height).toBe(fullHeight)
    expect(await page.locator('canvas').boundingBox()).toEqual(resized)
  } finally {
    await copy.close()
  }
})

test('4: with no room for it, there is no strip and the game takes the room', async ({ page, served }, info) => {
  test.skip(desktopOnly(info.project.name), 'one profile, made the size of the site frame on a small phone')
  const copy = await framed(served.built, top)
  try {
    await page.setViewportSize({ width: 325, height: 182 + 52 })
    await opened(page, copy.url)
    await expect(strip(page)).toBeHidden()
    const bottom = await page.evaluate(
      () => (document.body.firstElementChild as HTMLElement).getBoundingClientRect().bottom,
    )
    expect(bottom).toBe(182 + 52)
    // Room again, the strip again.
    await page.setViewportSize({ width: 1280, height: 720 })
    await expect(strip(page)).toBeVisible()
  } finally {
    await copy.close()
  }
})

test('6, 15: the strip follows the device as it is used, and the Controls screen agrees', async ({
  page,
  served,
}, info) => {
  test.skip(desktopOnly(info.project.name), 'every device on one profile')
  const copy = await framed(served.built, top)
  try {
    await padStandIn(page)
    await opened(page, copy.url)
    await padPress(page, 0)
    await slideAfter(page, 'pad')
    await page.keyboard.press('KeyK')
    await slideAfter(page, 'desk')
    await touchOn(page)
    await slideAfter(page, 'touch')
    // The mouse moving counts from the touch slide, once the browser's made-up mouse events are long past.
    await page.mouse.move(200, 200)
    await page.mouse.move(220, 210)
    await slideAfter(page, 'desk')
    expect(await deviceNow(page)).toBe('mouse')
    await stickPush(page, 0.9, 0)
    await stickPush(page, 0, 0)
    await slideAfter(page, 'pad')
    await page.mouse.wheel(0, 40)
    await slideAfter(page, 'desk')

    // What does not count: a held key's repeats, a resting stick, and mouse events right after a touch.
    await padPress(page, 0)
    await expect(strip(page)).toHaveAttribute('data-slide', 'pad')
    await page.evaluate(() =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', repeat: true })),
    )
    await stickPush(page, 0.2, 0.2)
    await slideAfter(page, 'pad')
    await touchOn(page)
    await page.mouse.down()
    await page.mouse.up()
    await slideAfter(page, 'touch')

    // Check that the Controls screen's key caps read the same store on a fresh visit.
    await opened(page, copy.url)
    await page.evaluate(() => window['__automata'].send('pause'))
    await page.evaluate(() => window['__automata'].send('settings'))
    await page.evaluate(() => window['__automata'].send('controls'))
    await screenIs(page, 'controls')
    // "Your keys" is a drop-down (step 8): open, its rows are on the page.
    await openSection(page, 'Your keys')
    const jump = page.locator('.automata-shell button.key').first()
    await padPress(page, 13)
    await expect(strip(page)).toHaveAttribute('data-device', 'pad')
    await expect(jump).toHaveText('Pad 1')
    await page.keyboard.press('ArrowDown')
    await expect(strip(page)).toHaveAttribute('data-device', 'keys')
    await expect(jump).toHaveText('Space')
    await page.mouse.click(5, 80)
    await expect(strip(page)).toHaveAttribute('data-device', 'mouse')
    await expect(jump).toHaveText('Right click')
  } finally {
    await copy.close()
  }
})

test('7: using the strip is not using a device, leaves no focus, and Space then plays the game', async ({
  page,
  served,
}, info) => {
  test.skip(desktopOnly(info.project.name), 'keys after a click are a computer journey')
  const copy = await framed(served.built, top)
  try {
    await opened(page, copy.url)
    const previous = strip(page).getByRole('button', { name: 'Previous' })
    await previous.click()
    await slideAfter(page, 'pad')
    expect(await deviceNow(page)).toBe('keys')
    await expect(previous).not.toBeFocused()
    await page.keyboard.down('Space')
    await frames(page, 10)
    await page.keyboard.up('Space')
    expect((await players(page))[0]?.jumping ?? 0).toBeGreaterThan(0)
    expect(await slideNow(page)).toBe('pad')
  } finally {
    await copy.close()
  }
})

test('7: a click, a scroll or a key on the strip is not the new key of a waiting action, and it keeps waiting', async ({
  page,
  served,
}, info) => {
  test.skip(desktopOnly(info.project.name), 'a remap by keys is a computer journey')
  const copy = await framed(served.built, top)
  try {
    await opened(page, copy.url)
    await page.evaluate(() => window['__automata'].send('pause'))
    await page.evaluate(() => window['__automata'].send('settings'))
    await page.evaluate(() => window['__automata'].send('controls'))
    await screenIs(page, 'controls')
    await openSection(page, 'Your keys')
    const before = JSON.stringify((await keptSettings(page))['bindings'] ?? null)
    await focusBy(page, 'keys', /^Jump/)
    await page.keyboard.press('Enter')
    const waiting = page.getByRole('button', { name: 'Jump: Press a key…' })
    await expect(waiting).toBeVisible()
    expect(await hintText(page, 'desk')).toBe('Leave it as it was Esc')

    await strip(page).getByRole('button', { name: 'Previous' }).click()
    await strip(page).hover()
    await page.mouse.wheel(0, 60)
    await strip(page).getByRole('button', { name: 'Next' }).focus()
    await page.keyboard.press('ArrowLeft')
    await frames(page, 5)
    await expect(waiting).toBeVisible()
    expect(JSON.stringify((await keptSettings(page))['bindings'] ?? null)).toBe(before)
  } finally {
    await copy.close()
  }
})

test('8: a pad unplugged for a second takes the strip back where it opened; plugged in and pressed, back again', async ({
  page,
  served,
}, info) => {
  test.skip(desktopOnly(info.project.name), 'one profile is enough for the pad')
  const copy = await framed(served.built, top)
  try {
    await padStandIn(page)
    await opened(page, copy.url)
    await padPress(page, 0)
    await expect(strip(page)).toHaveAttribute('data-slide', 'pad')
    // Still the pad half a second after, back on the keys a second after, and still there 3.5 s after.
    const start = Date.now()
    await unplug(page)
    await page.waitForTimeout(500)
    expect(await slideNow(page)).toBe('pad')
    await page.waitForTimeout(Math.max(0, 1500 - (Date.now() - start)))
    expect(await slideNow(page)).toBe('desk')
    await page.waitForTimeout(Math.max(0, 3500 - (Date.now() - start)))
    expect(await slideNow(page)).toBe('desk')
    await unplug(page, false)
    await padPress(page, 0)
    await slideAfter(page, 'pad')
  } finally {
    await copy.close()
  }
})

test('9: each screen shows its own controls: play, a menu, a slider, a waiting remap', async ({
  page,
  served,
}, info) => {
  test.skip(desktopOnly(info.project.name), 'the words of all three slides are read on one profile')
  const copy = await framed(served.built, top)
  try {
    await opened(page, copy.url)
    expect(await hintText(page, 'desk')).toBe('Move Arrows or Two-finger scroll Jump Space or Right click Pause Esc')
    expect(await hintText(page, 'touch')).toBe('◎ Move Jump')
    await expect(strip(page).getByRole('img', { name: 'Left stick' })).toHaveCount(1)
    await expect(strip(page).getByRole('img', { name: 'A button' })).toHaveCount(1)
    await expect(strip(page).getByRole('img', { name: 'Start' })).toHaveCount(1)

    // The pause screen has no Back button, but Esc and B go back.
    await page.keyboard.press('Escape')
    await screenIs(page, 'pause')
    expect(await hintText(page, 'desk')).toBe('Move ↑ ↓ Choose Enter Back Esc')
    expect(await hintText(page, 'touch')).toBe('Tap a button')
    await expect(strip(page).getByRole('img', { name: 'D-pad' })).toHaveCount(1)
    await expect(strip(page).getByRole('img', { name: 'B button' })).toHaveCount(1)

    await page.evaluate(() => window['__automata'].send('settings'))
    await page.evaluate(() => window['__automata'].send('sound'))
    await screenIs(page, 'sound')
    // The strip says what the focused part does (step 8, criterion 16): a switch is chosen, a slider is changed.
    await expect.poll(() => hintText(page, 'desk')).toBe('Move ↑ ↓ Choose Enter Back Esc')
    await page.keyboard.press('ArrowUp')
    await expect.poll(() => hintText(page, 'desk')).toBe('Move ↑ ↓ Change ← → Back Esc')
    await expect(strip(page).getByRole('img', { name: 'D-pad left' })).toHaveCount(1)

    await page.keyboard.press('Escape')
    await page.evaluate(() => window['__automata'].send('controls'))
    await screenIs(page, 'controls')
    await openSection(page, 'Your keys')
    await focusBy(page, 'keys', /^Jump/)
    await page.keyboard.press('Enter')
    expect(await hintText(page, 'desk')).toBe('Leave it as it was Esc')
    expect(await hintText(page, 'touch')).toBe('Leave it as it was Tap it again')
  } finally {
    await copy.close()
  }
})

for (const way of ['keys', 'pad'] as const)
  test(`16: by ${way}, on Accessibility the strip says what the focused part does: Open, Close, Change or Choose`, async ({
    page,
    served,
  }, info) => {
    test.skip(desktopOnly(info.project.name), 'keys and a pad are walked on one profile')
    if (way === 'pad') await padStandIn(page)
    const copy = await framed(served.built, top)
    try {
      await opened(page, copy.url)
      await page.evaluate(() => window['__automata'].send('pause'))
      await page.evaluate(() => window['__automata'].send('settings'))
      await page.evaluate(() => window['__automata'].send('accessibility'))
      await screenIs(page, 'accessibility')
      const slide = way === 'pad' ? 'pad' : 'desk'
      const move = (): Promise<void> => (way === 'pad' ? padPress(page, 13) : page.keyboard.press('ArrowDown'))
      const press = (): Promise<void> => (way === 'pad' ? padPress(page, 0) : page.keyboard.press('Enter'))
      // Down to the "Playing" heading, closed: Open.
      await focusBy(page, way, /^Playing/)
      await expect.poll(() => hintText(page, slide)).toContain('Open')
      // Opened: Close.
      await press()
      await expect(page.locator('.automata-shell [data-fold="open"]')).toHaveCount(1)
      await expect.poll(() => hintText(page, slide)).toContain('Close')
      // Into its rows: a slider says Change, any other part Choose.
      const seen = new Set<string>()
      for (let n = 0; n < 6; n += 1) {
        // oxlint-disable-next-line no-await-in-loop -- one step down at a time, reading the strip after each
        await move()
        // oxlint-disable-next-line no-await-in-loop
        const words = await hintText(page, slide)
        // oxlint-disable-next-line no-await-in-loop
        const kind = await page.evaluate(() => {
          const part = document.activeElement
          return part instanceof HTMLInputElement && part.type === 'range' ? 'slider' : 'other'
        })
        if (kind === 'slider') expect(words).toContain('Change')
        else if (!words.includes('Open') && !words.includes('Close')) expect(words).toContain('Choose')
        seen.add(kind)
      }
      expect(seen).toContain('slider')
    } finally {
      await copy.close()
    }
  })

for (const way of ['keys', 'pad'] as const)
  test(`11a: by ${way}, while a replay saves its video the strip says only Stop, and Stop ends it`, async ({
    page,
    served,
  }, info) => {
    test.skip(desktopOnly(info.project.name), 'keys and the pad are read on one profile')
    test.setTimeout(60_000)
    const copy = await framed(served.built, top)
    setRoundSeconds(copy.dir, 6)
    try {
      if (way === 'pad') await padStandIn(page)
      await opened(page, copy.url)
      await page.evaluate(() => window['__automata'].send('new-game'))
      await page.evaluate(() => window['__automata'].feedRuns([[400, [{ down: [], sticks: {} }]]]))
      await screenIs(page, 'lose')
      await page.getByRole('button', { name: 'Watch the replay' }).click()
      const slide = way === 'pad' ? 'pad' : 'desk'
      if (way === 'pad') await padPress(page, 2)
      else await page.getByRole('button', { name: 'Save the video', exact: true }).focus()
      if (way === 'keys') await page.keyboard.press('Enter')
      await expect(page.locator('.film-bar')).toBeVisible()
      await expect.poll(() => hintText(page, slide)).toBe(way === 'pad' ? 'Stop B' : 'Stop Esc')
      if (way === 'pad') await padPress(page, 1)
      else await page.keyboard.press('Escape')
      await expect(page.locator('.film-bar')).toHaveCount(0)
      await expect.poll(() => hintText(page, slide)).toMatch(/^Play or pause/)
    } finally {
      await copy.close()
    }
  })

// Step 8 walk, FAIL 1: in the example's 640x360 window the keyboard slide's replay hints were cut under Next.
for (const language of ['en', 'es'])
  for (const textSize of [0, 2])
    test(`11: in a 640x360 window, in ${language} at text ${textSize}, every replay hint on the keyboard slide is whole`, async ({
      page,
      served,
    }, info) => {
      test.skip(desktopOnly(info.project.name), 'the keyboard slide, on one profile')
      test.setTimeout(60_000)
      const copy = await framed(served.built, top)
      setRoundSeconds(copy.dir, 6)
      try {
        await page.setViewportSize({ width: 640, height: 360 })
        await page.addInitScript(
          (settings) => localStorage.setItem('automata:test-game:settings', JSON.stringify(settings)),
          { language, languagePicked: true, textSize },
        )
        await opened(page, copy.url)
        await page.evaluate(() => window['__automata'].send('new-game'))
        await page.evaluate(() => window['__automata'].feedRuns([[400, [{ down: [], sticks: {} }]]]))
        await screenIs(page, 'lose')
        await page.evaluate(() => window['__automata'].send('watch-replay'))
        await expect(page.locator('.replay-bar')).toBeVisible()
        await expect.poll(() => slideNow(page)).toBe('desk')
        await frames(page, 4)
        const line = strip(page).locator('.slide:nth-child(3) .line')
        const shown = (await line.boundingBox()) as Box
        const hints = await boxes(line.locator('.hint'))
        expect(hints).toHaveLength(4)
        const [, next] = await boxes(strip(page).locator('.turn'))
        for (const hint of hints) {
          expect(hint.x).toBeGreaterThanOrEqual(shown.x - 0.5)
          expect(hint.x + hint.width).toBeLessThanOrEqual(shown.x + shown.width + 0.5)
          expect(hint.y).toBeGreaterThanOrEqual(shown.y - 0.5)
          expect(hint.y + hint.height).toBeLessThanOrEqual(shown.y + shown.height + 0.5)
          expect(overlap(hint, next as Box)).toBe(false)
        }
        await expect(line).not.toHaveClass(/more/)
      } finally {
        await copy.close()
      }
    })

test('9: on the splash, Skip; under "Click to try", what the first screen will show', async ({
  page,
  served,
}, info) => {
  test.skip(desktopOnly(info.project.name), 'the words are read on one profile')
  const copy = await framed(served.built, { ...top, pressToStart: true }, { start: 'own' })
  try {
    await page.goto(copy.url)
    await page.waitForFunction(() => window['__automata']?.ready === true)
    // Step 7, D7: before the first press the hint floats in its bar; the strip keeps its place with no hint.
    await expect.poll(() => floatingText(page)).toBe('Move ↑ ↓ Choose Enter')
    expect(await hintText(page, 'desk')).toBe('')
    await page.getByRole('button', { name: 'Click to try' }).click()
    await answerStartup(page)
    await screenIs(page, 'splash')
    expect(await hintText(page, 'desk')).toBe('Skip Any key')
    expect(await hintText(page, 'touch')).toBe('Skip Tap anywhere')
    expect(await hintText(page, 'pad')).toBe('Skip Any button')
  } finally {
    await copy.close()
  }
})

test('10: after a remap the strip shows the new key at once, and a swap on both actions', async ({
  page,
  served,
}, info) => {
  test.skip(desktopOnly(info.project.name), 'a remap by keys is a computer journey')
  const copy = await framed(served.built, top)
  try {
    await opened(page, copy.url)
    const toControls = async (): Promise<void> => {
      await page.evaluate(() => window['__automata'].send('pause'))
      await page.evaluate(() => window['__automata'].send('settings'))
      await page.evaluate(() => window['__automata'].send('controls'))
      await screenIs(page, 'controls')
      // A second visit finds "Your keys" open, and the helper does nothing.
      await openSection(page, 'Your keys')
    }
    const toPlay = async (): Promise<void> => {
      for (const screen of ['settings', 'pause', 'play']) {
        // oxlint-disable-next-line no-await-in-loop -- one screen back at a time
        await page.keyboard.press('Escape')
        // oxlint-disable-next-line no-await-in-loop
        if (screen !== 'play') await screenIs(page, screen)
      }
      await page.waitForFunction(() => window['__automata'].screen() === 'play')
    }
    await toControls()
    await focusBy(page, 'keys', /^Jump/)
    await page.keyboard.press('Enter')
    await page.keyboard.press('ControlRight')
    await toPlay()
    expect(await hintText(page, 'desk')).toBe('Move Arrows or Two-finger scroll Jump Ctrl or Right click Pause Esc')
    await toControls()
    // Jump's own key, not its "Add a key": a key that takes Move's place swaps.
    await focusBy(page, 'keys', 'Jump: Ctrl')
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowLeft')
    await toPlay()
    expect(await hintText(page, 'desk')).toBe(
      'Move Left Ctrl, right →, up ↑, down ↓ or Two-finger scroll Jump ← or Right click Pause Esc',
    )
  } finally {
    await copy.close()
  }
})

test('11: the pad slide draws its buttons as pictures, each with its name', async ({ page, served }, info) => {
  test.skip(desktopOnly(info.project.name), 'one profile is enough for the pictures')
  const copy = await framed(served.built, top)
  try {
    await opened(page, copy.url)
    for (const name of ['Left stick', 'A button', 'Start']) {
      const picture = strip(page).getByRole('img', { name })
      // oxlint-disable-next-line no-await-in-loop -- one picture at a time
      await expect(picture.locator('svg')).toHaveAttribute('viewBox', '0 0 24 24')
    }
  } finally {
    await copy.close()
  }
})

async function swipeNext(page: Page) {
  await strip(page)
    .locator('.slides')
    .evaluate((slides) => slides.scrollBy({ left: slides.clientWidth, behavior: 'instant' }))
}

test('12: Previous and Next change the slide, dimmed at each end; so do a swipe and the arrows', async ({
  page,
  served,
}, info) => {
  const copy = await framed(served.built, top)
  try {
    await opened(page, copy.url)
    const previous = strip(page).getByRole('button', { name: 'Previous' })
    const next = strip(page).getByRole('button', { name: 'Next' })
    const touch = info.project.name !== 'computer'
    if (touch) {
      await expect(strip(page).locator('.turn')).toHaveCount(0)
      await swipeNext(page)
      await slideAfter(page, 'pad')
      expect(await deviceNow(page)).toBe('touch')
    }
    for (const button of [previous, next]) {
      // oxlint-disable-next-line no-await-in-loop -- one button at a time
      const size = await button.boundingBox()
      expect(size?.width).toBeGreaterThanOrEqual(44)
      expect(size?.height).toBeGreaterThanOrEqual(44)
    }
    if (touch) {
      await next.tap()
      await slideAfter(page, 'desk')
      await expect(next).toBeDisabled()
      return
    }
    await expect(next).toBeDisabled()
    await previous.click()
    await slideAfter(page, 'pad')
    expect(await deviceNow(page)).toBe('keys')
    // The arrows with the focus in the strip: neither the game nor the menu hears them.
    const before = (await players(page))[0]
    await previous.focus()
    await page.keyboard.down('ArrowLeft')
    await frames(page, 20)
    await page.keyboard.up('ArrowLeft')
    await slideAfter(page, 'touch')
    await expect(strip(page).locator('.turn')).toHaveCount(0)
    await expect(strip(page).locator('.slides')).toBeFocused()
    expect((await players(page))[0]?.x).toBe(before?.x)
    await page.keyboard.press('ArrowRight')
    await slideAfter(page, 'pad')
  } finally {
    await copy.close()
  }
})

test('13: in Spanish at once, with the words of every slide', async ({ page, served }) => {
  const copy = await framed(served.built, top)
  try {
    await opened(page, copy.url)
    await page.evaluate(() => window['__automata'].send('pause'))
    await page.evaluate(() => window['__automata'].send('settings'))
    await page.evaluate(() => window['__automata'].send('language'))
    await page.getByRole('radio', { name: 'Español' }).dispatchEvent('click')
    await expect(strip(page)).toHaveAttribute('aria-label', 'Controles')
    await expect(strip(page).getByRole('group', { name: 'Táctil', includeHidden: true })).toHaveCount(1)
    await expect(strip(page).getByRole('group', { name: 'Mando', includeHidden: true })).toHaveCount(1)
    await expect(strip(page).getByRole('group', { name: 'Teclado y ratón', includeHidden: true })).toHaveCount(1)
    expect(await hintText(page, 'touch')).toBe('Toca un botón')
  } finally {
    await copy.close()
  }
})

const longActions = [
  'putControlsBack',
  'leaveFullscreen',
  'helpSeeing',
  'helpHearing',
  'helpButtons',
  'seeTheCode',
  'cannotKeepSaves',
  'muteButton',
].map((label, index) => ({
  id: `action-${index}`,
  label,
  kind: 'button',
  keys: [`Digit${index + 1}`],
  pad: [`button:${index}`],
}))

test('RST-99: a paged line at its final width fits hints on the first resize', async ({ page }) => {
  const code = await bundle(join(import.meta.dirname, '../../src/hints/pages.ts'))
  await page.setContent('<div style="display:flex;width:120px"><span>Walk W</span><span>Pause Esc</span></div>')
  const result = await page.evaluate(async (source) => {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    const { pages }: typeof import('../../src/hints/pages.ts') = await import(url)
    const line = document.querySelector('div')!
    for (const hint of line.querySelectorAll('span')) hint.style.flex = '0 0 80px'
    // Deliver one callback before the font promise or a component update can measure the line.
    let resize: () => void
    window.ResizeObserver = class extends ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        super(callback)
        resize = () => callback([], this)
      }
    }
    const states: boolean[][] = []
    const pager = pages(line, (before, after) => states.push([before, after]))
    resize!()
    const first = line.innerText
    pager.turn(1)
    const second = line.innerText
    pager.destroy()
    return { first, second, states }
  }, code)
  expect(result).toEqual({
    first: 'Walk W',
    second: 'Pause Esc',
    states: [
      [false, true],
      [true, false],
    ],
  })
})

test('Paged controls keep keyboard hints whole and reachable on a narrow screen', async ({ page, served }) => {
  const copy = await framed(served.built, { controlsBanner: 'paged' }, { actions: longActions })
  try {
    await page.setViewportSize({ width: 360, height: 640 })
    await opened(page, copy.url)
    await page.keyboard.press('Shift')
    const line = strip(page).getByRole('group', { name: 'Keyboard and mouse' }).locator('.line')
    const next = strip(page).getByRole('button', { name: 'Next' })
    await expect(next).toBeEnabled()
    const hints = line.locator('.hint')
    await expect(hints).toHaveCount(longActions.length + 1)
    const seen: string[] = []
    async function readPage() {
      const visible = await line.evaluate((element) => {
        const box = element.getBoundingClientRect()
        return Array.from(element.children)
          .filter((hint) => getComputedStyle(hint).visibility !== 'hidden')
          .map((hint) => {
            const rect = hint.getBoundingClientRect()
            if (rect.left < box.left || rect.right > box.right) throw Error('Clipped hint ' + hint.textContent)
            return hint.textContent!
          })
      })
      expect(visible.length).toBeGreaterThan(0)
      seen.push(...visible)
      if (seen.length <= longActions.length) {
        await next.click()
        await readPage()
      }
    }
    await readPage()
    expect(seen).toEqual(await hints.allTextContents())
    await expect(next).toBeDisabled()
    await strip(page).getByRole('button', { name: 'Previous' }).click()
    await expect(next).toBeEnabled()
  } finally {
    await copy.close()
  }
})

test('13: eight long Spanish actions on a 320 px page scroll inside their slide, and nothing overlaps', async ({
  page,
  served,
}, info) => {
  test.skip(desktopOnly(info.project.name), 'one page made 320 px wide')
  const copy = await framed(served.built, top, { actions: longActions })
  try {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.addInitScript(() =>
      localStorage.setItem('automata:test-game:settings', JSON.stringify({ language: 'es' })),
    )
    await opened(page, copy.url)
    await expect(strip(page)).toHaveAttribute('aria-label', 'Controles')
    const band = await strip(page).boundingBox()
    expect(band?.height).toBe(96)
    const line = strip(page).locator('.slide:nth-child(3) .line')
    const sizes = await line.evaluate((part) => ({ scroll: part.scrollWidth, shown: part.clientWidth }))
    expect(sizes.scroll).toBeGreaterThan(sizes.shown)
    await expect(line).toHaveClass(/more/)
    const turns = await boxes(strip(page).getByRole('button'))
    const slides = await boxes(strip(page).locator('.slides'))
    for (const turn of turns) {
      expect(turn.x).toBeGreaterThanOrEqual(0)
      expect(turn.x + turn.width).toBeLessThanOrEqual(320)
      for (const shown of slides) expect(overlap(turn, shown)).toBe(false)
    }
  } finally {
    await copy.close()
  }
})

test('14: Tab reaches Previous and Next with a focus ring; a screen reader hears the region, each slide and which is in use', async ({
  page,
  served,
}, info) => {
  test.skip(desktopOnly(info.project.name), 'Tab is a computer journey')
  const copy = await framed(served.built, top)
  try {
    await opened(page, copy.url)
    const previous = strip(page).getByRole('button', { name: 'Previous' })
    for (let tries = 0; tries < 12; tries += 1) {
      // oxlint-disable-next-line no-await-in-loop -- one Tab at a time, looking after each
      if (await previous.evaluate((part) => part === document.activeElement)) break
      // oxlint-disable-next-line no-await-in-loop
      await page.keyboard.press('Tab')
    }
    await expect(previous).toBeFocused()
    expect(await previous.evaluate((part) => getComputedStyle(part).outlineStyle)).toBe('solid')
    await previous.blur()
    await previous.click()
    expect(await previous.evaluate((part) => getComputedStyle(part).outlineStyle)).not.toBe('solid')
    const current = strip(page).locator('[aria-roledescription="slide"][aria-current="true"]')
    await expect(current).toHaveCount(1)
    await expect(current).toHaveAttribute('aria-label', 'Keyboard and mouse')
    await expect(current.getByRole('img', { name: 'in use' })).toHaveCount(1)
  } finally {
    await copy.close()
  }
})

// Step 7, criterion 12 (CB-p and the owner's floating bar, D7): under "Tap to try" the hint floats at the bottom of the
// game's box and says what comes first; after the first tap it is gone and the strip shows its hints.
for (const held of ['upright', 'sideways'] as const)
  test(`12: under "Tap to try", held ${held}, the floating bar says what comes first`, async ({
    page,
    served,
  }, info) => {
    test.skip(info.project.name === 'computer', 'a touch screen held upright or sideways')
    const size = page.viewportSize() ?? { width: 360, height: 640 }
    const [short, long] = [Math.min(size.width, size.height), Math.max(size.width, size.height)]
    await page.setViewportSize(held === 'upright' ? { width: short, height: long } : { width: long, height: short })
    // Held sideways nothing is asked first: the language was picked and the warning seen on an earlier visit.
    if (held === 'sideways')
      await page.addInitScript(() =>
        localStorage.setItem('automata:test-game:settings', JSON.stringify({ languagePicked: true, flashSeen: true })),
      )
    const copy = await framed(served.built, { ...top, pressToStart: true })
    try {
      await page.goto(copy.url)
      await page.waitForFunction(() => window['__automata']?.ready === true)
      const cover = page.getByRole('button', { name: 'Tap to try' })
      const says = held === 'upright' ? 'Tap a button' : 'Move · Jump'
      await expect.poll(() => floatingText(page)).toBe(says)
      expect(await hintText(page, 'touch')).toBe('')
      const gameBox = page.locator('.automata-shell').locator('xpath=..')
      const [bar] = await boxes(floating(page))
      const [area] = await boxes(gameBox)
      const [play] = await boxes(cover.locator('.play'))
      const [words] = await boxes(cover.locator('.words'))
      if (!bar || !area || !play || !words) throw new Error('the bar, the box or "Tap to try" is not on the page')
      expect(bar.height).toBeGreaterThanOrEqual(44)
      expect(bar.x).toBeGreaterThanOrEqual(area.x)
      expect(bar.x + bar.width).toBeLessThanOrEqual(area.x + area.width)
      expect(bar.y).toBeGreaterThanOrEqual(area.y)
      expect(bar.y + bar.height).toBeLessThanOrEqual(area.y + area.height)
      expect(overlap(bar, play) || overlap(bar, words)).toBe(false)
      await expect(cover).toHaveAccessibleDescription(says)

      await cover.tap()
      await expect(floating(page)).toHaveCount(0)
      await answerStartup(page)
      expect(await hintText(page, 'touch')).not.toBe('')
      const [after] = await boxes(gameBox)
      expect(after).toEqual(area)
    } finally {
      await copy.close()
    }
  })

for (const width of [382, 482, 512, 638])
  test(`the controls strip opens aligned at ${width} px and stays aligned on resize`, async ({
    page,
    served,
  }, info) => {
    test.skip(desktopOnly(info.project.name), 'the desktop slide starts two widths from the left')
    const copy = await framed(served.built, { ...top, flashingWarning: false, gpuWarning: false })
    try {
      await page.setViewportSize({ width, height: 540 })
      await page.addInitScript(() => {
        const firstFrame = (): void => {
          const scroller = document.querySelector<HTMLElement>('.automata-controls-banner .slides')
          if (!scroller?.clientWidth) {
            requestAnimationFrame(firstFrame)
            return
          }
          scroller.dataset.firstOffset = String(Math.round(scroller.scrollLeft) - 2 * scroller.clientWidth)
        }
        requestAnimationFrame(firstFrame)
      })
      await opened(page, copy.url)
      const scroller = strip(page).locator('.slides')
      expect(await scroller.getAttribute('data-first-offset')).toBe('0')
      const aligned = async (): Promise<void> => {
        await frames(page, 2)
        const result = await scroller.evaluate((row) => {
          const showing = row.parentElement?.dataset.slide ?? ''
          const index = ['touch', 'pad', 'desk'].indexOf(showing)
          const view = row.getBoundingClientRect()
          const neighbours = Array.from(row.children).flatMap((slide, position) => {
            if (position === index) return []
            const words = document.createRange()
            words.selectNodeContents(slide)
            return Array.from(words.getClientRects()).some((rect) => rect.left < view.right && rect.right > view.left)
              ? [slide.textContent]
              : []
          })
          return { showing, offset: Math.round(row.scrollLeft) - index * row.clientWidth, neighbours }
        })
        expect(result).toEqual({ showing: 'desk', offset: 0, neighbours: [] })
      }
      await aligned()
      if (width === 482 || width === 382) {
        await page.setViewportSize({ width: width === 482 ? 382 : 482, height: 540 })
        await aligned()
      }
    } finally {
      await copy.close()
    }
  })

test.describe('desk cover', () => {
  test.use({ hasTouch: false })
  for (const contrast of [0, 1, 2]) {
    test(`the white cover keeps mouse hints legible at contrast ${contrast}`, async ({ page, served }) => {
      const copy = await framed(served.built, { ...top, pressToStart: true, turnSideways: false, gpuWarning: false })
      try {
        await page.addInitScript(
          (level) =>
            localStorage.setItem(
              'automata:test-game:settings',
              JSON.stringify({ languagePicked: true, flashSeen: true, contrast: level, palette: level }),
            ),
          contrast,
        )
        await page.goto(copy.url)
        const cover = floating(page)
        await expect(cover).toContainText('Right click')
        const { background, words } = await cover.evaluate((bar) => ({
          background: getComputedStyle(bar).backgroundColor,
          words: Array.from(bar.querySelectorAll('.words'), (part) => getComputedStyle(part).color),
        }))
        expect(words.length).toBeGreaterThan(0)
        for (const colour of words) expect(ratio(toRgb(colour), toRgb(background))).toBeGreaterThanOrEqual(4.5)
      } finally {
        await copy.close()
      }
    })
  }
})
