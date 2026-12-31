import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import { fillScreen, safeRoom } from '../../lib/room-screen.ts'
import type * as Scenes from '../../lib/radial-scenes.ts'
import type * as Receivers from '../../lib/radial-receivers.ts'
import type * as Stage from '../../lib/radial-stage.ts'

test.describe.configure({ mode: 'parallel' })
test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

for (const api of ['webgpu', 'webgl2'] as const) {
  test('RL-2b keeps the background unlit and warns only without lighting on ' + api, async ({ page }) => {
    await page.addInitScript(() => Object.assign(globalThis, { process: { env: { NODE_ENV: 'development' } } }))
    const notes: string[] = []
    page.on('console', (message) => {
      if (message.text().includes('Drawing a lit sprite')) notes.push(message.text())
    })
    const errors = await openRenderPage(page, new URL('../../lib/radial-scenes.ts', import.meta.url))
    const result = await run<typeof Scenes, 'receivers'>(page, 'receivers', api)
    expect(errors).toEqual([])
    expect(notes).toEqual([
      'Drawing a lit sprite unlit. Add lightModule2D, or module3D with a look, to light the stage.',
    ])
    expect(result).toMatchObject({
      empty: 0,
      after: 0,
      partial: [0, 16],
      report: { lights: 1, lowered: [] },
      tiled: 0,
    })
  })

  test('RL-2b assigns blended cards, groups and water to receivers on ' + api, async ({ page }) => {
    const warnings: string[] = []
    page.on('console', (message) => {
      if (/unreachable/i.test(message.text())) warnings.push(message.text())
    })
    const errors = await openRenderPage(page, new URL('../../lib/radial-receivers.ts', import.meta.url))
    const { full, dim, bright, water } = await run<typeof Receivers, 'cards'>(page, 'cards', api)
    expect(errors).toEqual([])
    expect(warnings).toEqual([])
    expect(full[0]).toEqual([160, 192, 224, 255])
    expect(full[4]).toEqual(full[0])
    for (const index of [0, 4, 6, 8, 10]) {
      expect(dim[index]).toEqual(full[index])
      expect(bright[index]).toEqual(full[index])
    }
    // Only the floor takes the light. The glass texture contributes another factor of 0.6.
    for (const [index, alpha] of [
      [1, 0.3],
      [2, 0.5],
      [3, 0.6],
      [5, 0.6 * 0.6],
      [11, 1 - 0.5 * 0.5],
    ] as const) {
      for (const [pixels, intensity] of [
        [full, 1],
        [dim, 0.25],
        [bright, 2],
      ] as const) {
        for (const [channel, floor] of [128, 96, 64].entries()) {
          const expected = floor * intensity * (1 - alpha) + full[0]![channel]! * alpha
          expect(Math.abs(pixels[index]![channel]! - expected)).toBeLessThanOrEqual(1.5)
        }
        expect(pixels[index]![3]).toBe(255)
      }
    }
    for (const index of [7, 9]) {
      for (const [channel, value] of full[index]!.entries()) {
        expect(dim[index]![channel]).toBeLessThanOrEqual(value)
        expect(Math.abs(dim[index]![channel]! - (channel === 3 ? 255 : value / 4))).toBeLessThanOrEqual(1)
      }
    }
    expect(water).toEqual([
      [32, 24, 16, 255],
      [128, 96, 64, 255],
    ])
  })

  test('RL-2b matches hand and scene lights and keeps shadows on their plane on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/radial-receivers.ts', import.meta.url))
    const result = await run<typeof Receivers, 'reach'>(page, 'reach', api)
    expect(errors).toEqual([])
    expect(result).toMatchObject({
      same: true,
      plane: [255, 0, 0, 96],
      scene: [255, 0, 255, 96],
      report: { lights: 2, lowered: [] },
    })
  })

  test('RL-2a matches the reference, eight directions and two zooms on ' + api, async ({ page }) => {
    const errors = await openRenderPage(page, new URL('../../lib/radial-scenes.ts', import.meta.url))
    const result = await run<typeof Scenes, 'reference'>(page, 'reference', api)
    const grid = await run<typeof Scenes, 'grid'>(page, 'grid', api)
    expect(grid.lowered).toEqual([{ setting: 'torch', reason: 'shadowMapWidth' }])
    expect(grid.outside).toBe(67)
    // At zoom 2 the centre snaps to pixel 49. Both pixels 32 away are inside the first band.
    expect(grid.band).toEqual([191, 255, 255, 191])
    const pairs = await run<typeof Scenes, 'compass'>(page, 'compass', api)
    const blend = await run<typeof Scenes, 'blended'>(page, 'blended', api)
    expect(errors).toEqual([])
    expect(result.report).toMatchObject({ lights: 5, shadowLights: 2, lowered: [] })
    expect(result.maximum, result.worst).toBeLessThanOrEqual(1)
    expect(pairs).toEqual(Array.from({ length: 16 }, () => [0, 0, 255]))
    expect(blend).toMatchObject({ centre: 255, near: 255 })
    expect(blend.blend).toBeGreaterThan(0)
    expect(blend.difference).toBeGreaterThan(0)
  })

  test('RL-2a ignores the torch wall, handles a bow-tie and releases the map on ' + api, async ({ page }) => {
    await page.addInitScript(() => Object.assign(globalThis, { process: { env: { NODE_ENV: 'development' } } }))
    const warnings: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'warning') warnings.push(message.text())
    })
    const errors = await openRenderPage(page, new URL('../../lib/radial-scenes.ts', import.meta.url))
    const result = await run<typeof Scenes, 'oddShapes'>(page, 'oddShapes', api)
    expect(errors).toEqual([])
    expect(result).toMatchObject({
      inside: [255, 255, 0],
      near: [255, 255, 0],
      blocked: [0, 0, 0],
      top: [255, 0, 0],
      bow: [0, 0, 0],
      difference: 0,
    })
    expect(warnings.filter((text) => text.includes('Ignoring occluder'))).toHaveLength(1)
    expect(warnings.filter((text) => text.includes('Ignoring litInside'))).toHaveLength(1)
    expect(result.medium.buffers).toBe(147456)
    expect(result.low.buffers).toBe(36864)
    expect(result.restored).toEqual(result.medium)
    expect(result.shutdown.buffers).toBe(0)
    expect(result.shutdown.textures).toBe(4 + 96 * 96 * 4)
  })

  test('RL-2b lights the far wall through two arches on ' + api, async ({ page, browserName }) => {
    const errors = await openRenderPage(page, new URL('../../../../../examples/cellar/main.ts', import.meta.url))
    const frame = await run<typeof import('../../../../../examples/cellar/main.ts'), 'farWall'>(page, 'farWall', api)
    expect(frame.backend).toBe(api)
    expect(frame.report).toMatchObject({
      quality: 'medium',
      lights: 3,
      shadowLights: 2,
      lowered: [
        { setting: 'torch', reason: 'shadowMapWidth' },
        { setting: 'lamp', reason: 'shadowMapWidth' },
      ],
    })
    const output = process.env.AUTOMATA_CELLAR_CAPTURES
    const webkit = browserName === 'webkit'
    const canvas = page.locator('canvas')
    async function check(width: number, height: number) {
      await fillScreen(page, width, height)
      const main = width === 640
      if (!output || (webkit ? api !== 'webgpu' || !main : api === 'webgl2' && !main) || width === 1280) return
      const suffix = main ? '-' + (webkit ? 'webkit' : api) : ''
      await page.screenshot({ path: output + '/far-wall-' + width + 'x' + height + suffix + '.png', scale: 'css' })
    }
    await check(640, 360)
    await check(390, 844)
    await check(844, 390)
    await check(768, 1024)
    await check(1024, 768)
    await check(1280, 720)
    await page.setViewportSize({ width: 640, height: 360 })
    await expect(canvas).toHaveCSS('width', '640px')
    const original = await canvas.screenshot({ scale: 'css' })
    await safeRoom(page, original)
    await canvas.click()
    expect(original.equals(await canvas.screenshot({ scale: 'css' }))).toBe(false)
    await canvas.press('Enter')
    await canvas.blur()
    expect(original.equals(await canvas.screenshot({ scale: 'css' }))).toBe(true)
    expect(errors).toEqual([])
  })

  test('RL-2a torch-lit cellar at five review sizes on ' + api, async ({ page }, info) => {
    const errors = await openRenderPage(page, new URL('../../lib/torch-cellar.ts', import.meta.url))
    const result = await run<typeof import('../../lib/torch-cellar.ts'), 'cellarFrame'>(page, 'cellarFrame', api)
    expect(errors).toEqual([])
    expect(result.backend).toBe(api)
    expect(result.report).toMatchObject({ quality: 'medium', lights: 2, shadowLights: 1 })
    expect(result.report.lowered).toEqual([{ setting: 'torch', reason: 'shadowMapWidth' }])
    expect(result.report.segments).toBeGreaterThan(0)
    expect(result.centre).toBe(255)
    expect(result.shadow!).toBeLessThan(result.floor!)
    async function resize(width: number, height: number) {
      await page.setViewportSize({ width, height })
      await expect.poll(() => page.evaluate(() => window.visualViewport?.scale)).toBe(1)
      const frameWidth = Math.min(width, 640)
      const frameHeight = (frameWidth * 360) / 640
      await expect
        .poll(() => page.locator('canvas').boundingBox())
        .toEqual({
          x: (width - frameWidth) / 2,
          y: (height - frameHeight) / 2,
          width: frameWidth,
          height: frameHeight,
        })
    }
    for (const [width, height] of [
      [640, 360],
      [390, 844],
      [844, 390],
      [768, 1024],
      [1024, 768],
    ] as const) {
      // oxlint-disable-next-line no-await-in-loop -- resize the same frame before each capture
      await resize(width, height)
      const name = 'rl-2a-torch-lit-cellar-' + width + 'x' + height + '-' + api + '.png'
      // oxlint-disable-next-line no-await-in-loop
      await page.screenshot({ path: info.outputPath(name), scale: 'css' })
      // oxlint-disable-next-line no-await-in-loop
      await info.attach(name, { path: info.outputPath(name), contentType: 'image/png' })
    }
  })

  test('RL-2a moves a torch past a pillar for 600 frames on ' + api, async ({ page }) => {
    test.setTimeout(180000)
    const errors = await openRenderPage(page, new URL('../../lib/radial-stage.ts', import.meta.url))
    const result = await run<typeof Stage, 'motion'>(page, 'motion', api)
    console.log(api, JSON.stringify(result))
    expect(errors).toEqual([])
    expect(result.samples[1]).toEqual(result.samples[0])
    expect(result.unchanged).toBe(449)
    expect(result.changedBytes).toBe(0)
    for (const [index, radius] of [32, 64, 128].entries()) {
      expect(result.moved[index]).toBeGreaterThan(0)
      expect(result.maximum[index]).toBeLessThanOrEqual(Math.ceil((radius - 16) / 16) + 1)
    }
  })
}
