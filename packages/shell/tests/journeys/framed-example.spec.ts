import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FrameLocator, Locator, Page } from '@playwright/test'
import { expect, framed, frames, test as base } from '../lib/fixture.ts'
import { builtWithSix, closeSix, six } from '../lib/six-languages.ts'

const example = { topBar: {}, controlsBanner: true, pressToStart: true }
const test = base.extend<{ embedded: FrameLocator }>({
  embedded: async ({ page, served, viewport }, use) => {
    if (!viewport) throw new Error('A phone viewport is required')
    const copy = await framed(served.built, example)
    try {
      const game = await embed(page, served, copy.url, viewport.width, viewport.height - 80)
      await expect(game.getByRole('button', { name: 'Tap to try' })).toBeVisible()
      await use(game)
    } finally {
      await copy.close()
    }
  },
})
test.use({ hasTouch: true })

async function embed(page: Page, parent: { built: string; url: string }, url: string, width: number, height: number) {
  writeFileSync(
    join(parent.built, 'example.html'),
    `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
        <body style="margin:0;height:300vh"><button style="display:block;height:72px">Before</button>
        <iframe allow="gamepad" style="display:block;border:0" width="${width}" height="${height}" src="${url}"></iframe>`,
  )
  await page.goto(parent.url + 'example.html')
  const game = page.frameLocator('iframe')
  await expect(game.locator('.automata-controls-banner')).toBeVisible()
  return game
}

async function swipe(page: Page, target: Locator, direction: 'left' | 'up'): Promise<void> {
  const horizontal = direction === 'left'
  const area = await target.boundingBox()
  if (!area) throw new Error('Swipe target is missing')
  const x = area.x + area.width * (horizontal ? 0.8 : 0.5)
  const y = area.y + area.height / 2
  const session = await page.context().newCDPSession(page)
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let step = 1; step <= 8; step++) {
    const point = horizontal ? { x: x - (area.width * step) / 12, y } : { x, y: y - step * 10 }
    // oxlint-disable-next-line no-await-in-loop -- move one finger in sequence
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await session.detach()
}

async function startGame(page: Page, cover: Locator) {
  await page.evaluate(async () => {
    let previous = window.scrollY
    let stable = 0
    while (stable < 6) {
      // oxlint-disable-next-line no-await-in-loop -- wait for the swipe's momentum to end before resetting the page
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      stable = window.scrollY === previous ? stable + 1 : 0
      previous = window.scrollY
    }
    window.scrollTo(0, 0)
  })
  await cover.tap()
  await expect(cover).toBeHidden()
  await page.evaluate(() => window.scrollTo(0, 0))
}

async function checkGestures(target: Locator, touchAction: string) {
  const gestures = await target.evaluate((element) => {
    const style = getComputedStyle(element)
    const prevented = (type: string) => {
      const event = new Event(type, { bubbles: true, cancelable: true })
      element.dispatchEvent(event)
      return event.defaultPrevented
    }
    return {
      userSelect: style.userSelect,
      touchAction: style.touchAction,
      contextmenu: prevented('contextmenu'),
      selectstart: prevented('selectstart'),
    }
  })
  expect(gestures).toEqual({ userSelect: 'none', touchAction, contextmenu: true, selectstart: true })
}

for (const [width, height] of [
  [360, 640],
  [640, 360],
] as const) {
  test.describe(`${width} × ${height}`, () => {
    test.use({ viewport: { width, height } })

    test('Tab starts on the parent page', async ({ page, embedded }) => {
      await expect(embedded.locator('.automata-press-to-start')).not.toBeFocused()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button', { name: 'Before' })).toBeFocused()
    })

    for (const selector of ['.automata-top-bar', '.automata-controls-banner']) {
      test(`swiping up on ${selector} scrolls the parent`, async ({ page, embedded }) => {
        const scroll = () => page.evaluate(() => window.scrollY)
        expect(await scroll()).toBe(0)
        await swipe(page, embedded.locator(selector), 'up')
        await expect.poll(scroll).toBeGreaterThan(0)

        await startGame(page, embedded.locator('.automata-press-to-start'))
        expect(await scroll()).toBe(0)
        await swipe(page, embedded.locator(selector), 'up')
        await expect.poll(scroll).toBeGreaterThan(0)
      })
    }

    test('the panel blocks selection and long-press menus without blocking panning', async ({ embedded }) => {
      await checkGestures(embedded.locator('.automata-top-bar'), 'pan-y')
      await checkGestures(embedded.locator('.automata-controls-banner'), 'pan-x pan-y')
      await checkGestures(embedded.locator('.automata-press-to-start'), 'pan-x pan-y')
      await checkGestures(embedded.locator('[data-automata="box"]'), 'pan-x pan-y')
    })

    test('swiping up on the game scrolls the parent only before Tap to try', async ({ page, embedded }) => {
      const box = embedded.locator('[data-automata="box"]')
      const cover = embedded.locator('.automata-press-to-start')
      const scroll = () => page.evaluate(() => window.scrollY)
      await swipe(page, box, 'up')
      await expect.poll(scroll).toBeGreaterThan(0)
      await expect(cover).toBeVisible()

      await startGame(page, cover)
      await checkGestures(box, 'none')
      await swipe(page, box, 'up')
      await frames(page, 10)
      expect(await scroll()).toBe(0)
    })

    test('horizontal swipe changes the controls slide', async ({ page, embedded }) => {
      await swipe(page, embedded.locator('.slides'), 'left')
      await expect(embedded.locator('.automata-controls-banner')).toHaveAttribute('data-slide', 'pad')
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
    })
  })
}

test.describe('310 × 496 frame', () => {
  test.afterAll(closeSix)
  for (const language of six) {
    test(`touch hints fit in the strip in ${language}`, async ({ page, served }) => {
      const copy = await framed((await builtWithSix()).built, { ...example, gpuWarning: false })
      try {
        await page.addInitScript((code) => {
          localStorage.setItem(
            'automata:test-game:settings',
            JSON.stringify({ language: code, languagePicked: true, flashSeen: true }),
          )
        }, language)
        const game = await embed(page, served, copy.url, 310, 496)
        await game.locator('.automata-press-to-start').tap()
        const strip = game.locator('.automata-controls-banner')
        const touch = strip.locator('.slide').first()
        const line = touch.locator('.line')
        const buttons = game.locator('.touch .pad')
        await expect(buttons).toHaveCount(2)
        const labels = await buttons.evaluateAll((pads) => pads.map((pad) => pad.ariaLabel))
        const face = (await buttons.last().innerText()).trim()
        await expect(line.locator('.hint > span')).toHaveText(labels.filter((label) => label !== face).map(String))
        await expect(line.locator('kbd')).toHaveText(['◎', face])
        await line.evaluate(async () => {
          await document.fonts.ready
        })
        const banner = await strip.boundingBox()
        await expect(touch.locator('.name')).toHaveCount(0)
        const hint = await line.boundingBox()
        if (!banner || !hint) throw new Error('Missing strip or touch hint')
        expect(banner.height).toBe(34)
        expect(hint.y).toBeGreaterThanOrEqual(banner.y)
        expect(hint.y + hint.height).toBeLessThanOrEqual(banner.y + banner.height)
        const size = await line.evaluate((part) => ({
          overflow: part.scrollWidth - part.clientWidth,
          height: part.scrollHeight,
          rows:
            part.querySelector('.hint')!.getBoundingClientRect().height /
            Number.parseFloat(getComputedStyle(part).lineHeight),
        }))
        expect(size.overflow).toBeLessThanOrEqual(0)
        expect(size.height).toBeLessThanOrEqual(hint.height)
        expect(size.rows).toBeLessThanOrEqual(1)
        await page.keyboard.press('Shift')
        await expect(strip).toHaveAttribute('data-slide', 'desk')
        await expect(strip.locator('.slide').last().locator('.line')).toHaveClass(/more/)
      } finally {
        await copy.close()
      }
    })
  }
})
