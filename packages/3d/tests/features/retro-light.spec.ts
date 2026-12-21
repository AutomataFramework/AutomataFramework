import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { roomFiles } from '../lib/retro-rooms/files.ts'
import { retroLit } from '../lib/reference-lights.ts'
import { open } from './page.ts'
test.use({
  browserName: 'chromium',
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
const fixture = join(import.meta.dirname, '../lib/retro-rooms')
async function capture(page: Page) {
  return page.evaluate(async () => {
    const stage = await window.blockout.start()
    stage.pause()
    stage.drawNow()
    const frame = stage.canvas.toDataURL()
    const { colour, depth, owner } = await stage.readTargets3D()
    return {
      frame,
      targets: [colour, depth, owner].map((array) =>
        new Uint8Array(array.buffer, array.byteOffset, array.byteLength).toBase64(),
      ),
    }
  })
}
for (const backend of ['webgl2', 'webgpu'] as const) {
  test('BFY-24 unchanged blockout ' + backend, async ({ page, context }) => {
    await open(page, backend)
    const actual = await capture(page)
    const before = await context.newPage()
    await before.route('http://localhost/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>body{margin:0;height:100vh}</style>' }),
    )
    await before.goto('http://localhost/')
    if (backend === 'webgl2') await before.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    const content = process.env.BLOCKOUT_BASE
      ? readFileSync(process.env.BLOCKOUT_BASE, 'utf8')
      : await bundle(join(fixture, '../blockout/browser.ts'), undefined, [
          {
            name: 'original-blockout-light',
            load(id) {
              if (!id.endsWith('/light-shaders/retro.ts')) return
              return `export const retroGLSL='float retroLit(vec3 n,vec4 light,vec2 surface){return light.w+(1.-light.w)*max(dot(n,light.xyz),0.);}'
              export const retroWGSL='fn retroLit(n:vec3f,light:vec4f,surface:vec2f)->f32{return light.w+(1.-light.w)*max(dot(n,light.xyz),0.);}'`
            },
          },
        ])
    await before.addScriptTag({ type: 'module', content })
    await before.waitForFunction(() => !!window.blockout)
    const expected = await capture(before)
    expect(actual.frame.length).toBeGreaterThan(2000)
    expect(actual.frame === expected.frame, 'frame').toBe(true)
    for (const [index, key] of ['colour', 'depth', 'owner'].entries())
      expect(actual.targets[index] === expected.targets[index], key).toBe(true)
  })
  for (const look of ['automata', 'plain']) {
    test('BFY-26 BFY-29 BFY-32 retro rooms ' + backend + ' ' + look, async ({ page }, info) => {
      const files = roomFiles()
      const code = await bundle(join(fixture, 'browser.ts'))
      await page.route('http://localhost/**', (route) => {
        const name = new URL(route.request().url()).pathname.slice(1)
        if (!name)
          return route.fulfill({
            contentType: 'text/html',
            body: '<!doctype html><style>body{margin:0;height:100vh}</style>',
          })
        return route.fulfill({ body: files.get(name)! })
      })
      if (backend === 'webgl2')
        await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
      await page.goto('http://localhost/')
      await page.addScriptTag({ type: 'module', content: code })
      await page.waitForFunction(() => !!window.beautify)
      await page.evaluate(async (name) => {
        window.walkTo = (await window.beautify(name)).move
      }, look)
      const result = await page.evaluate(async () => {
        const stage = window['__automata3D']
        const quality = ([1, 2, 3] as const).map((level) => {
          stage.quality(level)
          return stage.quality3D()
        })
        const sample = async () => {
          const { owner, colour, width } = await stage.readTargets3D()
          function mean(id: number) {
            let total = 0,
              count = 0
            for (const [index, value] of owner.entries())
              if (
                value === id &&
                owner[index - 1] === id &&
                owner[index + 1] === id &&
                owner[index - width] === id &&
                owner[index + width] === id
              ) {
                total += colour[index * 4 + 3]!
                count++
              }
            return total / count
          }
          return [mean(11), mean(12), mean(21), mean(22), mean(31)]
        }
        const frames = []
        for (const x of [-1.7, -0.25, 0.25, 1.7]) {
          window.walkTo(x)
          // oxlint-disable-next-line no-await-in-loop
          frames.push(await sample())
        }
        return { frames, backend: stage.rendererName3D(), quality }
      })
      expect(result.backend).toBe(backend)
      expect(result.quality).toEqual([1, 2, 3])
      for (const [left, right, robot, other] of result.frames) {
        expect(left).toBe(result.frames[0]![0])
        expect(right).toBe(result.frames[0]![1])
        expect(Math.abs(left! - 255 * retroLit(0.8, 0.5, 1))).toBeLessThanOrEqual(1)
        expect(Math.abs(right! - 255 * retroLit(0.32, 0, 1))).toBeLessThanOrEqual(1)
        expect(Math.abs(robot! - left!)).toBeLessThanOrEqual(1)
        expect(Math.abs(other! - right!)).toBeLessThanOrEqual(1)
      }
      expect(result.frames[0]![4]).toBeGreaterThan(result.frames[3]![4]!)
      if (process.env.SHOTS)
        await page.screenshot({ path: join(process.env.SHOTS, [info.project.name, backend, look].join('-') + '.png') })
    })
  }
}
