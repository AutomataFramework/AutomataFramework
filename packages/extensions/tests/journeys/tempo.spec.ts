import { test, expect } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { bundle } from '../../../../tests/lib/bundle.ts'
declare global {
  interface Window {
    tempoTest: Pick<typeof import('./tempo.ts'), 'render' | 'stems' | 'reverseFade' | 'spatialCue' | 'loopedStems'>
  }
}
test.beforeEach(async ({ page }) => {
  const code = await bundle(fileURLToPath(new URL('./tempo.ts', import.meta.url)))
  await page.addScriptTag({
    type: 'module',
    content: code + '\nwindow.tempoTest={render,stems,reverseFade,spatialCue,loopedStems}',
  })
  await page.waitForFunction(() => !!window.tempoTest)
})
test('two stems cancel sample for sample over a minute and follow a changing quality', async ({ page }) => {
  expect(await page.evaluate(() => window.tempoTest.stems())).toEqual({
    starts: 2,
    length: 488000,
    aligned: true,
    audible: true,
  })
})
test('interactive sounds and music cut on the next bar with one stinger', async ({ page }) => {
  const results = await page.evaluate(() =>
    Promise.all([true, false].map((music) => window.tempoTest.render(music, 'bar'))),
  )
  expect(results[0]!.before).toEqual(['low'])
  for (const result of results)
    expect(result).toMatchObject({ first: 16000, starts: 3, onset: 0.75, cues: 80, after: 0.5 })
})
test('a clip can change now, on the next beat or at its end and crossfade in beats', async ({ page }) => {
  const results = await page.evaluate(() =>
    Promise.all((['now', 'beat', 'end'] as const).map((at) => window.tempoTest.render(false, at, 1))),
  )
  for (const result of results) {
    expect(result.first).toBe(result.boundary)
    expect(result.onset).toBe(0.375)
    expect(result.middle).toBeCloseTo(0.625 * Math.SQRT1_2, 5)
    expect(result.after).toBe(0.5)
  }
})
test('music without tempo keeps the original samples across a cut', async ({ page }) => {
  expect(await page.evaluate(() => window.tempoTest.render(true, 'now', 0, true))).toMatchObject({
    legacyMatch: true,
    starts: 2,
  })
})

test('reversing a crossfade or stop keeps the next bar on the original clock', async ({ page }) => {
  const cuts = await page.evaluate(() => Promise.all([false, true].map(window.tempoTest.reverseFade)))
  expect(cuts).toEqual([16000, 16000])
})

test('an interactive stinger follows the volume, distance and pan of its request', async ({ page }) => {
  const [left, right] = await page.evaluate(() => window.tempoTest.spatialCue())
  expect(left).toBeCloseTo(0.25 * Math.cos((3 * Math.PI) / 8), 5)
  expect(right).toBeCloseTo(0.25 * Math.sin((3 * Math.PI) / 8), 5)
})

test('all synchronized stems crossfade at each playlist loop seam', async ({ page }) => {
  const { seam } = await page.evaluate(() => window.tempoTest.loopedStems())
  for (const sample of seam) expect(sample).toBeCloseTo(0.375, 5)
})

test('an end transition lands on the third crossfaded playlist boundary', async ({ page }) => {
  const { cut } = await page.evaluate(() => window.tempoTest.loopedStems())
  expect(cut).toBe(9000)
})
