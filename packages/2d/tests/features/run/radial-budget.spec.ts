import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { fitScale } from '@automataframework/core'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import { fillScreen } from '../../lib/room-screen.ts'
import type * as Proof from '../../lib/radial-budget.ts'
import type * as Budget from '../../../../../examples/budget/main.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

const fixture = new URL('../../lib/radial-budget.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const) {
  test('RL-7 ranks whole shapes, lamps and feet through flicker on ' + api, async ({ page }) => {
    await page.addInitScript(() => Object.assign(globalThis, { process: { env: { NODE_ENV: 'development' } } }))
    const warnings: string[] = []
    page.on('console', (message) => {
      if (message.text().startsWith('2D lighting reduced by')) warnings.push(message.text())
    })
    const errors = await openRenderPage(page, fixture)
    const [bright, dim] = await run<typeof Proof, 'ranking'>(page, 'ranking', api)
    expect(errors).toEqual([])
    expect(dim).toEqual(bright)
    expect(bright).toMatchObject({
      quality: 'low',
      lights: 8,
      shadowLights: 4,
      segments: 128,
      groundShadows: 32,
      lowered: [
        { setting: 'i', reason: 'maximumLights' },
        { setting: 'off', reason: 'maximumLights' },
        ...['f', 'g', 'h'].map((setting) => ({ setting, reason: 'maximumShadowLights' })),
        { setting: '0', reason: 'maximumSegments' },
        { setting: '1', reason: 'maximumGroundShadows' },
      ],
    })
    expect(warnings).toHaveLength(4)
    expect(new Set(warnings).size).toBe(4)
  })

  test('RL-7 keeps the player and hazard visible with crisp low shadows on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, fixture)
    const { pixel, smooth } = await run<typeof Proof, 'low'>(page, 'low', api)
    expect(errors).toEqual([])
    for (const result of [pixel, smooth]) {
      expect(result).toMatchObject({
        same: true,
        previous: 'low',
        quality: 'medium',
        player: [0, 255, 0],
        hazard: [255, 0, 0],
        shadow: [0, 0, 0],
      })
      expect(result.lowered).toContainEqual({ setting: 'torch', reason: 'softSamples' })
    }
    expect(pixel.edge.toSorted()).toEqual([0, 255])
    expect(pixel.sizes).toEqual([96, 96])
    expect(smooth.sizes).toEqual([48, 96])
  })
}

const frames = process.env.CI ? 90 : 600
const budgetPage = readFileSync(new URL('../../../../../examples/budget/index.html', import.meta.url), 'utf8')

async function checkControls(page: Page) {
  const toggle = page.locator('summary')
  await expect(toggle).toBeVisible()
  expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await toggle.click()
  const controls = page.locator('summary:visible, select:visible, input:visible, button:visible')
  await expect(controls).toHaveCount(5)
  const boxes = await controls.evaluateAll((targets) =>
    targets.map((target) => target.getBoundingClientRect().toJSON()),
  )
  for (const [index, box] of boxes.entries()) {
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(box.left).toBeGreaterThanOrEqual(0)
    expect(box.top).toBeGreaterThanOrEqual(0)
    expect(box.right).toBeLessThanOrEqual(page.viewportSize()!.width)
    expect(box.bottom).toBeLessThanOrEqual(page.viewportSize()!.height)
    for (const other of boxes.slice(0, index))
      expect(box.top >= other.bottom || box.left >= other.right || box.right <= other.left).toBe(true)
  }
  await toggle.click()
}

const mean = (strip: number[]) => strip.reduce((total, value) => total + value, 0) / strip.length

async function checkLighting(page: Page, image: Buffer, pixelArt: boolean) {
  const brightness = await page.evaluate(async (source) => {
    const picture = new Image()
    picture.src = 'data:image/png;base64,' + source
    await picture.decode()
    const { width, height } = picture
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const brush = canvas.getContext('2d')!
    brush.drawImage(picture, 0, 0)
    const { data } = brush.getImageData(0, 0, width, height)
    const rows = new Float64Array(height)
    const columns = new Float64Array(width)
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4
        const light = 0.2126 * data[index]! + 0.7152 * data[index + 1]! + 0.0722 * data[index + 2]!
        rows[y]! += light / width
        columns[x]! += light / height
      }
    return { rows: [...rows], columns: [...columns] }
  }, image.toString('base64'))
  const scale = fitScale(brightness.columns.length, brightness.rows.length, 640, 360, pixelArt)
  function checkAxis(lines: number[], size: number) {
    const edge = Math.round((lines.length - size * scale) / 2)
    if (!edge) return
    const band = Math.min(edge, Math.round(40 * scale))
    const interior = mean(lines.slice(edge, lines.length - edge))
    // Average across mortar and brick. An unlit tile brightens the whole strip at the room boundary.
    for (const side of [lines, lines.toReversed()]) {
      const average = (start: number) => mean(side.slice(start, start + band))
      expect(average(0)).toBeLessThanOrEqual(interior + 5)
      expect(average(edge - band) - average(edge)).toBeLessThan(12)
    }
  }
  checkAxis(brightness.rows, 360)
  checkAxis(brightness.columns, 640)
}

for (const scene of ['reference', 'cap-stress'] as const) {
  for (const mode of ['pixel-art', 'smooth'] as const) {
    test('RL-7 measures lighting and fills the screen in ' + scene + ' ' + mode, async ({ page }, info) => {
      test.setTimeout(600_000)
      await page.setViewportSize({ width: 640, height: 360 })
      const errors = await openRenderPage(page, new URL('../../../../../examples/budget/main.ts', import.meta.url))
      const result = await page.evaluate(
        async (options) => {
          const { checks } = globalThis as unknown as { checks: typeof Budget }
          const measure = await checks.budget(options)
          return measure()
        },
        { scene, mode, frames },
      )
      await info.attach('Lighting budget', { body: JSON.stringify(result, null, 2), contentType: 'application/json' })
      console.log(JSON.stringify(result))
      const stress = scene === 'cap-stress'
      const scale = mode === 'pixel-art' ? 1 : 2
      expect(result).toMatchObject({
        label: 'Real-device performance not measured',
        scene,
        mode,
        frames,
        width: 640 * scale,
        height: 360 * scale,
        allocations: { textures: 0, buffers: 0 },
        lighting: {
          quality: 'medium',
          lights: stress ? 17 : 10,
          shadowLights: 8,
          segments: stress ? 256 : 64,
          groundShadows: stress ? 64 : 12,
        },
      })
      expect(result.last).toEqual(result.baseline)
      expect(result.lighting.instances).toBeGreaterThan(0)
      expect(result.lighting.lowered.every((item) => item.reason === 'shadowMapWidth')).toBe(true)
      expect(result.median).toBeGreaterThan(0)
      expect(result.p95).toBeGreaterThanOrEqual(result.median)
      expect(result.prepare).toBeGreaterThanOrEqual(0)
      expect(['timer query', 'fitted']).toContain(result.gpu.method)
      expect(Number.isFinite(result.gpu.milliseconds)).toBe(true)
      await page.evaluate((html) => {
        const markup = new DOMParser().parseFromString(html, 'text/html')
        document.head.append(markup.querySelector('style')!)
        document.body.append(markup.querySelector('details')!)
      }, budgetPage)
      async function checkScreen(width: number, height: number) {
        await page.locator('details').evaluate((panel) => panel.setAttribute('hidden', ''))
        const image = await fillScreen(page, width, height, true)
        await checkLighting(page, image, mode === 'pixel-art')
        await page.locator('details').evaluate((panel) => panel.removeAttribute('hidden'))
        await checkControls(page)
      }
      await checkScreen(640, 360)
      await checkScreen(390, 844)
      await checkScreen(844, 390)
      await checkScreen(768, 1024)
      await checkScreen(1024, 768)
      await checkScreen(1280, 720)
      expect(errors).toEqual([])
    })
  }
}
