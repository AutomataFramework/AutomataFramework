import { expect, test } from '@playwright/test'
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

for (const scene of ['reference', 'cap-stress'] as const) {
  for (const mode of ['pixel-art', 'smooth'] as const) {
    test('RL-7 measures 600 frames and fills the screen in ' + scene + ' ' + mode, async ({ page }, info) => {
      test.setTimeout(600_000)
      await page.setViewportSize({ width: 640, height: 360 })
      const errors = await openRenderPage(page, new URL('../../../../../examples/budget/main.ts', import.meta.url))
      const result = await page.evaluate(
        async (options) => {
          const { checks } = globalThis as unknown as { checks: typeof Budget }
          const measure = await checks.budget(options)
          return measure()
        },
        { scene, mode },
      )
      await info.attach('Lighting budget', { body: JSON.stringify(result, null, 2), contentType: 'application/json' })
      console.log(JSON.stringify(result))
      const stress = scene === 'cap-stress'
      const scale = mode === 'pixel-art' ? 1 : 2
      expect(result).toMatchObject({
        label: 'Real-device performance not measured',
        scene,
        mode,
        frames: 600,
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
      await fillScreen(page, 640, 360, true)
      await fillScreen(page, 390, 844)
      await fillScreen(page, 844, 390)
      await fillScreen(page, 768, 1024)
      await fillScreen(page, 1024, 768)
      await fillScreen(page, 1280, 720, true)
      expect(errors).toEqual([])
    })
  }
}
