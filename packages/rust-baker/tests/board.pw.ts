import { createHash } from 'node:crypto'
import { test, expect, chromium, webkit } from '@playwright/test'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { keepBake } from '@automataframework/world-builder'
import { bundle } from '../../../tests/lib/bundle.ts'
import { chromium3DLaunchOptions } from '../../../tests/lib/chromium-3d.ts'
import { decodePng } from '../../art/src/lib/png.ts'
import { createRustBaker } from '../src/index.ts'
import { alcove, beforeSettings, afterSettings, materialBounce } from './alcove.ts'
import type { Board } from './browser.ts'

declare global {
  interface Window {
    board: Board
  }
}

const root = mkdtempSync(join(tmpdir(), 'comparison-'))
const output = process.env.BAKER_FRAMES ?? join(root, 'frames')
const input = alcove()
let code: string
test.beforeAll(async () => {
  mkdirSync(output, { recursive: true })
  const start = performance.now()
  const before = await keepBake(input, beforeSettings, join(root, 'before'))
  const middle = performance.now()
  const after = await keepBake(
    input,
    afterSettings,
    join(root, 'after'),
    createRustBaker({ threads: availableParallelism(), ...materialBounce }),
  )
  const end = performance.now()
  const results = ['before', 'after'].map((side, index) => {
    const report = JSON.parse(readFileSync(join(root, side, 'report.json'), 'utf8'))
    report.wallSeconds = (index ? end - middle : middle - start) / 1000
    return report
  })
  console.log(results)
  writeFileSync(join(output, 'timings.json'), JSON.stringify(results, null, 2) + '\n')
  writeFileSync(join(root, 'before-ts.bin'), before)
  writeFileSync(join(root, 'after-rust.bin'), after)
  writeFileSync(join(root, 'shell.glb'), input.shell)
  code = await bundle(join(import.meta.dirname, 'browser.ts'))
})
test.afterAll(() => rmSync(root, { recursive: true, force: true }))

for (const engine of ['webkit', 'chromium'] as const)
  for (const api of ['webgpu', 'webgl2'] as const) {
    test(engine + ' ' + api + ' lights a dynamic mesh and a splat character', async () => {
      const browser = engine === 'webkit' ? await webkit.launch() : await chromium.launch(chromium3DLaunchOptions())
      try {
        const page = await browser.newPage()
        page.on('pageerror', (error) => console.error(error))
        await page.route('http://localhost/**', (route) => {
          const name = new URL(route.request().url()).pathname.slice(1)
          if (['before-ts.bin', 'after-rust.bin', 'shell.glb'].includes(name))
            return route.fulfill({ body: readFileSync(join(root, name)) })
          return route.fulfill({ body: '<!doctype html><body></body>', contentType: 'text/html' })
        })
        await page.goto('http://localhost/')
        await page.addScriptTag({ type: 'module', content: code })
        await page.waitForFunction(() => !!window.board)
        const capture = async (file: string) => {
          const { png, ...data } = await page.evaluate(
            ([backend, name, materials]) => window.board(backend, name, JSON.parse(materials)),
            [api, file, JSON.stringify(input.materials)] as const,
          )
          const stem = engine + '-' + api + '-' + file.split('.')[0]
          const image = Buffer.from(png, 'base64')
          writeFileSync(join(output, stem + '.png'), image)
          writeFileSync(join(output, stem + '.json'), JSON.stringify(data, null, 2) + '\n')
          console.log(stem, data)
          const { rgba } = decodePng(image)
          expect(rgba.every((value, index) => index % 4 !== 3 || value === 255)).toBe(true)
          expect(createHash('sha256').update(rgba).digest('hex')).toBe(data.presented)
          expect(data.api).toBe(api)
          expect(data.probes).toBe(file === 'before-ts.bin' ? 18 : 280)
          if (engine === 'webkit' && api === 'webgpu') expect(data.fallback).toBe(false)
          expect(data.problems).toEqual([])
          expect(data.bytes).toEqual({ buffers: 0, textures: 0 })
          return data
        }
        const before = await capture('before-ts.bin')
        const after = await capture('after-rust.bin')
        expect(after.probes).toBeGreaterThan(before.probes)
        for (const subject of ['wall', 'mesh', 'splat'] as const) {
          expect(after[subject].pixels).toBe(before[subject].pixels)
          expect(after[subject].pixels).toBeGreaterThan(500)
          const delta = after[subject].rgb.map((value, index) => value - before[subject].rgb[index]!)
          expect(Math.max(...delta) - Math.min(...delta)).toBeGreaterThan(1)
        }
      } finally {
        await browser.close()
      }
    })
  }
