import type { RoomSample } from '../fixtures/beautify/compare.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { roomFiles } from '../fixtures/beautify/files.ts'
test.use({
  browserName: 'chromium',
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
const fixture = join(import.meta.dirname, '../fixtures/beautify')
for (const backend of ['webgl2', 'webgpu']) {
  test('BFY-38 BFY-40 modern room ' + backend, async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    const files = roomFiles()
    const code = await bundle(join(fixture, 'compare.ts'), undefined, [
      {
        name: 'observe-surface-frame',
        transform(source, id) {
          if (id.endsWith('/features/draw/draw.ts'))
            return source.replace('backend.drawSurfaces({', 'backend.drawSurfaces(window.roomFrame={')
        },
      },
    ])
    await page.route('http://localhost/**', (route) => {
      const name = new URL(route.request().url()).pathname.slice('/beautify/'.length)
      if (!name)
        return route.fulfill({ contentType: 'text/html', body: readFileSync(join(fixture, 'index.html'), 'utf8') })
      if (name === 'main.js') return route.fulfill({ contentType: 'text/javascript', body: code })
      return route.fulfill({ body: files.get(name)! })
    })
    if (backend === 'webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    for (const room of ['modern', 'single', 'dark']) {
      // oxlint-disable-next-line no-await-in-loop
      await page.goto('http://localhost/beautify/?look=plain&room=' + room)
      // oxlint-disable-next-line no-await-in-loop
      await page.waitForFunction(
        () => !!window['__automata3D'] && !!window.walkTo && !!window.roomFrame && !!window.compareRoom,
      )
      // oxlint-disable-next-line no-await-in-loop
      const result = await page.evaluate(async () => {
        const frames = [-1, -0.25, -0.01, 0, 0.01, 0.25, 1].map((x) => {
          window.walkTo(x)
          return Array.from(new Set(window.figureModes()))
        })
        window.walkTo(0.25)
        return { frames, backend: window['__automata3D'].rendererName3D(), samples: await window.compareRoom() }
      })
      expect(result.backend).toBe(backend)
      expect(result.frames).toEqual([[0], [0], [0], [0], [1], [1], [1]])
      const samples: RoomSample[] = result.samples
      for (const { target, actual, maximumError } of samples) {
        for (const [index, value] of target.entries()) expect(Math.abs(value - actual[index]!)).toBeLessThanOrEqual(2)
        if (room === 'dark') {
          expect(maximumError).toBeLessThanOrEqual(2)
          expect(actual[3]).toBe(61)
          expect(Math.min(...actual.slice(0, 3))).toBeGreaterThan(0)
        }
      }
      const [red, green, blue] = result.samples[0]!.actual
      if (room === 'dark') expect(samples[0]!.actual).toEqual([139, 177, 212, 61])
      if (room === 'single') expect(red!).toBeGreaterThan(blue!)
      if (room === 'modern') {
        expect(red!).toBeGreaterThan(green!)
        expect(blue!).toBeGreaterThan(green!)
        if (process.env.SHOTS)
          // oxlint-disable-next-line no-await-in-loop
          await page.screenshot({ path: join(process.env.SHOTS, info.project.name + '-' + backend + '-modern.png') })
      }
    }
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    for (const name of ['Vintage (Retro)', 'Modern', 'Automata', 'Plain']) {
      // oxlint-disable-next-line no-await-in-loop
      await expect(button(name)).toBeInViewport({ ratio: 1 })
      // oxlint-disable-next-line no-await-in-loop
      await expect(button(name)).toBeVisible()
    }
    async function switchTo(name: string, room: string, look: string) {
      await button(name).click()
      await page.waitForURL((url) => url.searchParams.get('room') === room && url.searchParams.get('look') === look)
      await page.waitForFunction(() => !!window.walkTo && !!window.roomFrame)
      await expect(button(name)).toHaveAttribute('aria-pressed', 'true')
      expect(
        await page.evaluate(() => {
          window.walkTo(1)
          return Array.from(new Set(window.figureModes()))
        }),
      ).toEqual([room === 'modern' ? 1 : 0])
    }
    await switchTo('Vintage (Retro)', 'retro', 'plain')
    await switchTo('Automata', 'retro', 'automata')
    await switchTo('Modern', 'modern', 'automata')
    await switchTo('Plain', 'modern', 'plain')
    expect(errors).toEqual([])
  })
}
