import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import type { Stage3D, Targets } from '@automataframework/3d'
import { chromium3DLaunchOptions, limitExtensions } from '../../../../scripts/chromium-3d.ts'
import { buildModern } from '../../../../scripts/preview.ts'
import { paceFrames } from '../../../examples-3d/camera/pace.ts'
import { chooseGalleryLanguage } from '../../../examples-3d/camera/start.ts'

type Browser = typeof globalThis & {
  __automata: { state(): { game: { progress: number } } }
  __automata3D: { stage: Stage3D; read(): Promise<Targets> }
  indirect: number
}

test.use({
  deviceScaleFactor: 1,
  hasTouch: true,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})

async function sample(page: Page, progress: number) {
  await page.waitForFunction((stop) => (globalThis as Browser)['__automata'].state().game.progress === stop, progress, {
    timeout: 90000,
  })
  return page.evaluate(async () => {
    const host = globalThis as Browser
    const { stage, read } = host['__automata3D']
    const previous = (await read()).owner.slice()
    host.indirect = 0
    const { owner } = await read()
    const { detailLevels, gpuCulling, grassBlades } = stage.look().passes.medium
    const trace = stage.trace3D()
    const forward = trace.find((row) => row.node === 'forward')!
    return {
      backend: stage.rendererName3D(),
      indirect: host.indirect,
      moving: owner.filter((id, index) => id === 65535 && previous[index] !== id).length,
      visibility: trace.find((row) => row.node === 'visibility')?.passes ?? 0,
      draws: forward.draws,
      triangles: forward.triangles,
      grass: owner.filter((id) => id === 65535).length,
      inlay: owner.filter((id) => id === 10).length,
      urns: owner.filter((id) => id >= 20 && id < 28).length,
      passes: { detailLevels, gpuCulling, grassBlades },
      quality: stage.quality3D(),
      fallback: stage.lowered().some((row) => row.pass === 'gpuCulling'),
    }
  })
}

for (const backend of ['webgl2', 'webgpu'] as const)
  test(backend + ' Station 4 compares detail and culling on the same garden walk', async ({ page }, info) => {
    test.setTimeout(300000)
    const folder = info.outputPath('modern')
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    await buildModern(folder)
    await paceFrames(page)
    await limitExtensions(page)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.route('http://localhost/modern/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(8) || 'index.html') }),
    )
    if (backend === 'webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    else
      await page.addInitScript(() => {
        const encoder = GPURenderPassEncoder.prototype
        const submit = encoder.drawIndirect
        encoder.drawIndirect = function (...args) {
          const host = globalThis as Browser
          host.indirect++
          submit.apply(this, args)
        }
      })
    await page.emulateMedia({ reducedMotion: backend === 'webgpu' ? 'no-preference' : 'reduce' })
    await page.setViewportSize({ width: 844, height: 390 })
    await page.goto('http://localhost/modern/?station=geometry&tier=medium')
    const tap = (name: string) => page.getByRole('button', { name, exact: true }).tap({ timeout: 60000 })
    const group = (name: string) =>
      expect(page.getByRole('group', { name, exact: true })).toBeVisible({ timeout: 60000 })
    const capture = (name: string) =>
      page.screenshot({ path: join(directory, backend + '-garden-' + name + '.png'), timeout: 60000 })
    await page.getByRole('button', { name: /to try/ }).tap({ timeout: 120000 })
    await chooseGalleryLanguage(page)
    await tap('Start')
    await group('View: 4 · Geometry')
    await group('Mood: Detail & culling')
    await group('Tier: Medium')
    const far = await sample(page, 0)
    await capture('far')
    await tap('Walk')
    const near = await sample(page, 1)
    await capture('near')
    await tap('Splat')
    await group('Splat: Off')
    const directNear = await sample(page, 1)
    await tap('Walk')
    const direct = await sample(page, 0)
    await capture('direct')
    await tap('Mood')
    await group('Mood: Grass')
    await tap('Splat')
    await group('Splat: Off')
    const bare = await sample(page, 0)
    await capture('bare')
    await info.attach('Station 4 readings', {
      body: JSON.stringify({ far, near, directNear, direct, bare }),
      contentType: 'application/json',
    })
    expect(far.quality).toBe(2)
    expect(far.backend).toBe(backend)
    expect(far.passes).toMatchObject({ detailLevels: true, gpuCulling: true })
    expect(far.grass).toBeGreaterThan(500)
    expect(far.urns).toBeGreaterThan(500)
    expect(near.inlay).toBeGreaterThan(500)
    expect(directNear.inlay).toBeGreaterThan(500)
    expect(Math.abs(near.inlay - directNear.inlay)).toBeLessThan(near.inlay * 0.01)
    expect(direct.passes).toMatchObject({ detailLevels: false, gpuCulling: false })
    expect(direct.visibility).toBe(0)
    expect(direct.indirect).toBe(0)
    if (backend === 'webgpu') expect(direct.moving).toBeGreaterThan(0)
    else expect(direct.moving).toBe(0)
    expect(direct.grass).toBeGreaterThan(500)
    expect(bare.grass).toBe(0)
    expect(bare.draws).toBeLessThan(direct.draws)
    if (backend === 'webgpu') {
      expect(far.visibility).toBe(4)
      expect(far.indirect).toBeGreaterThan(0)
    } else {
      expect(far.visibility).toBe(0)
      expect(far.fallback).toBe(true)
      expect(far.triangles).toBeLessThan(direct.triangles)
    }
    expect(errors).toEqual([])
  })
