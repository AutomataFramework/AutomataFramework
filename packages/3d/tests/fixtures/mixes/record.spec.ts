import { expect, test, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openRenderPage, renderLaunchOptions } from '../../../../core/tests/lib/render-page.ts'
import { mixes, type Mix } from './mixes.ts'
import { motions, type Motion } from './motion.ts'
import { minAlpha, motionTileHashes, reviewPng } from './png.ts'
import type * as Checks from './page.ts'

test.use({
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
test.setTimeout(600_000)

async function record(page: Page, requests: (Mix | Motion)[]) {
  const errors = await openRenderPage(page, new URL('./page.ts', import.meta.url))
  const directory = test.info().outputPath('q2')
  mkdirSync(directory, { recursive: true })
  for (const [index, request] of requests.entries()) {
    const name =
      'name' in request ? request.name + '-' + request.quality : 'still-' + String(index + 1).padStart(2, '0')
    // oxlint-disable-next-line no-await-in-loop -- release the stage before opening the next one
    const { rgba, ...frame } = await page.evaluate((item) => {
      const { checks } = globalThis as unknown as { checks: typeof Checks }
      return checks.capture(item)
    }, request)
    expect(errors, name).toEqual([])
    expect(
      frame.trace.some((row) => row.draws > 0),
      name,
    ).toBe(true)
    expect(
      frame.lowered.map((item) => item.pass),
      name,
    ).not.toContain('lighting')
    if ('lighting' in request) {
      expect(frame.look.lighting).toBe(request.lighting)
      expect(frame.look.atmosphere).toBe(request.atmosphere)
    }
    const pixels = Buffer.from(rgba, 'base64')
    expect(minAlpha(pixels), name).toBe(255)
    expect(
      pixels.some((value, offset) => value !== pixels[offset % 4]),
      name,
    ).toBe(true)
    if ('name' in request) {
      expect([frame.width, frame.height], name).toEqual([1920, 900])
      const tiles = motionTileHashes(pixels)
      // Settled poses may match their moving counterparts, but each camera path must advance.
      expect(new Set(tiles.slice(0, 24)).size, name).toBe(24)
      expect(new Set(tiles.slice(24)).size, name).toBe(6)
    }
    const presented = createHash('sha256').update(pixels).digest('hex')
    const evidence = { unit: 'M4A.0q2', status: 'provisional', request, ...frame, presented }
    writeFileSync(join(directory, name + '.png'), reviewPng(frame.width, frame.height, pixels))
    writeFileSync(join(directory, name + '.json'), JSON.stringify(evidence, null, 2) + '\n')
  }
}

test('M4A.0q2 records the pairwise stills with their traces', async ({ page }) => {
  await record(page, mixes())
})

test('M4A.0q2 records a walk, turn and shadow crossing for each look and tier', async ({ page }) => {
  await record(page, motions)
})
