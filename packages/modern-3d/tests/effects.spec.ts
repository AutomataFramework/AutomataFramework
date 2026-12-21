import type { effects } from './effects-browser.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../tests/lib/bundle.ts'
test.use({
  browserName: 'chromium',
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
test('Modern shader pixels preserve detail, move history and scatter bright light', async ({ page }) => {
  const code = await bundle(join(import.meta.dirname, 'effects-browser.ts'))
  await page.route('http://localhost/effects', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<main></main>' }),
  )
  await page.route('http://localhost/effects.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: code }),
  )
  await page.goto('http://localhost/effects')
  const pixels = await page.evaluate(async () => {
    const path = './effects.js'
    const module: { effects: typeof effects } = await import(path)
    return module.effects()
  })
  expect(pixels.brilliant[0]!).toBeGreaterThan(pixels.neutral[0]!)
  expect(pixels.brilliant[1]!).toBeLessThan(pixels.neutral[1]!)
  expect(pixels.agx).not.toEqual(pixels.neutral)
  for (let i = 0; i < 16; i += 4) {
    const channels = pixels.greys.slice(i, i + 3)
    expect(Math.max(...channels) - Math.min(...channels)).toBeLessThanOrEqual(1)
    expect(channels[0]).toBeGreaterThan(0)
  }
  // Under successive Halton offsets the stationary point stays still, its moving neighbour does not.
  expect(pixels.motion).toEqual(Array.from({ length: 4 }, () => [0, 255]))
  expect(pixels.sharp[0]).toBe(pixels.soft[0])
  expect(pixels.sharp[1]!).toBeGreaterThan(pixels.soft[1]!)
  expect(pixels.still).not.toEqual(pixels.moving)
  expect(pixels.fog[0]).toBe(Math.round(255 * (1 - Math.exp(-1))))
  expect(pixels.fog[1]!).toBeLessThan(6)
  expect(pixels.temporal[0]).toBe(51)
  expect(pixels.temporal[1]!).toBeGreaterThan(63)
  expect(pixels.temporal[1]!).toBeLessThan(96)
  expect(pixels.occlusion).toEqual([51, Math.round(255 * 0.375 * 0.25)])
  expect(pixels.glow[0]!).toBeGreaterThan(0)
  expect(pixels.glow[1]!).toBeGreaterThan(pixels.glow[0]!)
})
