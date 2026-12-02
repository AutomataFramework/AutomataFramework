// The splash's moves are anime.js's, scaled by Less motion: at 0 the logo grows in and fades in, at 1 it only fades in,
// in 0.4 of the time, and at 2 nothing moves. Every frame from the first is written down, so a move cannot hide.
import { type Page } from '@playwright/test'
import { expect, open, test } from '../lib/fixture.ts'

type Frame = { at: number; opacity: number; scale: number; inline: string }

async function watchLogo(page: Page, motion: number): Promise<void> {
  await page.addInitScript((level) => {
    localStorage.setItem('automata:test-game:settings', JSON.stringify({ motion: level }))
    const frames: Frame[] = []
    Object.assign(globalThis, { logoFrames: frames })
    const look = (): void => {
      const logo = document.querySelector<HTMLElement>('.automata-shell .splash .logo')
      if (logo) {
        const style = getComputedStyle(logo)
        const matrix = style.transform === 'none' ? 1 : new DOMMatrix(style.transform).a
        frames.push({
          at: performance.now(),
          opacity: Number(style.opacity),
          scale: matrix,
          inline: logo.getAttribute('style') ?? '',
        })
      }
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  }, motion)
}
const framesOf = (page: Page): Promise<Frame[]> =>
  page.evaluate(() => (globalThis as unknown as { logoFrames: Frame[] }).logoFrames)

/** Waits until the logo has been still for a while, then gives every frame seen. */
async function settled(page: Page): Promise<Frame[]> {
  await page.waitForFunction(() => {
    const all = (globalThis as unknown as { logoFrames: Frame[] }).logoFrames
    const first = all[0]
    return first !== undefined && performance.now() - first.at > 1000
  })
  return framesOf(page)
}

test('Less motion 0: the splash logo grows in and fades in, then is left as the CSS has it', async ({ page, game }) => {
  await watchLogo(page, 0)
  await open(page, game)
  const frames = await settled(page)
  expect(frames[0]?.opacity).toBeLessThan(0.5)
  expect(Math.min(...frames.map((f) => f.scale))).toBeLessThan(0.97)
  const last = frames.at(-1)
  expect(last?.opacity).toBe(1)
  expect(last?.scale).toBe(1)
  expect(last?.inline).toBe('')
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('Less motion 1: the splash logo only fades in, in 0.4 of the time', async ({ page, game }) => {
  await watchLogo(page, 1)
  await open(page, game)
  const frames = await settled(page)
  expect(frames[0]?.opacity).toBeLessThan(0.5)
  expect(frames.every((f) => f.scale === 1)).toBe(true)
  const done = frames.find((f) => f.opacity === 1)
  // 0.6 s at full motion, so 0.24 s here; a frame or two over is fine, the full 0.6 s is not.
  expect((done?.at ?? Infinity) - (frames[0]?.at ?? 0)).toBeLessThan(450)
})

test('Less motion 2: nothing on the splash moves', async ({ page, game }) => {
  await watchLogo(page, 2)
  await open(page, game)
  const frames = await settled(page)
  expect(frames.every((f) => f.opacity === 1 && f.scale === 1 && f.inline === '')).toBe(true)
})
