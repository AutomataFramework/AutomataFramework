import { chromium3DLaunchOptions } from '../../../../scripts/chromium-3d.ts'
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildPose } from '../../../../scripts/preview.ts'
import { start } from '../../camera/start.ts'
import { jointWorld3D, loadFigures3D } from '../../../3d/src/scene.ts'
import type { Targets3D } from '../../../3d/src/index.ts'
type Browser = typeof globalThis & {
  __automata: {
    feedRuns(runs: [number, { down: string[]; sticks: Record<string, number[]> }[]][]): void
    state(): {
      entities: {
        pose3D: { matrices: number[] }
        motion3D: { intent: { speed: number; action?: { progress: number } } }
      }[]
    }
  }
  __automata3D: { position(): { x: number }; read(): Promise<Targets3D>; rendererName3D(): string }
}
test.describe.configure({ timeout: 240000 })
test.use({
  browserName: 'chromium',
  hasTouch: true,
  launchOptions: chromium3DLaunchOptions(),
})
for (const backend of ['webgl2', 'webgpu'])
  test('PHY-91 plants both feet and reaches for the box on ' + backend, async ({ page }, info) => {
    const folder = info.outputPath('pose')
    await buildPose(folder)
    const manifest = JSON.parse(readFileSync(join(folder, 'automata.json'), 'utf8'))
    const figures = await loadFigures3D(manifest, async (path) => readFileSync(join(folder, path)))
    if (!figures.ok) throw Error(figures.problems[0]!.message)
    const rig = figures.value.get('watchman-figure')!.rig
    if (backend === 'webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('http://localhost/pose/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(6) || 'index.html') }),
    )
    await page.goto('http://localhost/pose/')
    await start(page)
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].rendererName3D())).toBe(backend)
    await page.keyboard.down('d')
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].position().x > 6)
    await page.keyboard.up('d')
    await page.waitForFunction(
      () => (globalThis as Browser)['__automata'].state().entities[0]!.motion3D.intent.speed === 0,
    )
    async function capture(name: string) {
      const { matrices, visible, boxCenter } = await page.evaluate(async () => {
        const host = globalThis as Browser
        const { owner, width, height } = await host['__automata3D'].read()
        return {
          matrices: host['__automata'].state().entities[0]!.pose3D.matrices,
          visible: [owner.includes(60001), owner.includes(60002), owner.some((id) => id > 0 && id < 60000)],
          // Use the 640 by 360 game frame, excluding the extra sky and floor on tall screens.
          boxCenter:
            (owner.indexOf(60002) + owner.lastIndexOf(60002)) / (2 * width * Math.min(height, (width * 360) / 640)),
        }
      })
      expect(visible).toEqual([true, true, true])
      await expect(page.locator('canvas').first()).toBeVisible()
      await page.screenshot({
        path: join(process.env.POSE_SHOTS ?? info.outputDir, info.project.name + '-' + backend + '-' + name + '.png'),
      })
      const joint = (part: string) => jointWorld3D(rig, matrices, part, new Float32Array(16))
      return {
        boxCenter,
        hand: joint('handRight'),
        // Watchman faces +Z in bind space. Transform that direction by the skin matrix.
        facingUp: matrices[rig.joints.findIndex((bone) => bone.name === 'head') * 16 + 9]!,
        feet: ['footLeft', 'footRight'].map((part) => joint(part)[13]!),
      }
    }
    async function reach(drag: number) {
      await page.evaluate(
        (y) =>
          (globalThis as Browser)['__automata'].feedRuns([
            [1, [{ down: ['act'], sticks: { 'look-drag': [0, y] } }]],
            [110, [{ down: [], sticks: {} }]],
          ]),
        drag,
      )
      await page.waitForFunction(
        () => ((globalThis as Browser)['__automata'].state().entities[0]!.motion3D.intent.action?.progress ?? 0) > 0.42,
      )
    }
    await reach(1)
    const low = await capture('low')
    await page.waitForFunction(() => !(globalThis as Browser)['__automata'].state().entities[0]!.motion3D.intent.action)
    await reach(-2)
    const high = await capture('high')
    expect(Math.abs(high.boxCenter - low.boxCenter)).toBeGreaterThan(0.1)
    expect(high.hand[13]!).toBeGreaterThan(low.hand[13]!)
    expect(high.facingUp - low.facingUp).toBeGreaterThan(0.2)
    for (const [index, height] of low.feet.entries()) expect(high.feet[index]).toBeCloseTo(height, 2)
    expect(errors).toEqual([])
  })
