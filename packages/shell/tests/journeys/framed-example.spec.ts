import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FrameLocator, Locator, Page } from '@playwright/test'
import { expect, framed, frames, test as base } from '../lib/fixture.ts'
import { builtWithSix, closeSix, shellWords, six } from '../lib/six-languages.ts'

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
      })
    }

    test('swiping up on the game leaves the parent in place', async ({ page, embedded }) => {
      await swipe(page, embedded.locator('[data-automata="box"]'), 'up')
      await frames(page, 10)
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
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
        await expect(line).toHaveText(shellWords(language)['hintScreenButtons']!)
        await line.evaluate(async () => {
          await document.fonts.ready
        })
        const banner = await strip.boundingBox()
        const name = await touch.locator('.name').boundingBox()
        const hint = await line.boundingBox()
        if (!banner || !name || !hint) throw new Error('Missing strip, device name or touch hint')
        expect(banner.height).toBe(96)
        expect(name.y).toBeGreaterThanOrEqual(banner.y)
        expect(hint.y).toBeGreaterThanOrEqual(name.y + name.height)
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
        expect(size.rows).toBeLessThanOrEqual(2)
        await expect(strip.locator('.slide').last().locator('.line')).toHaveClass(/more/)
      } finally {
        await copy.close()
      }
    })
  }
})
