import { expect, test } from '@playwright/test'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { installBridge } from '../../../../tests/consumers/bridge.ts'
import { renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'

type Trace = { node: string; draws: number }[]
type Picture = {
  hash: string
  colours: number
  left: number
  right: number
  greenLeft: number
  red: number
  green: number
}
type Change = { delta: number; rows: number[]; left: number; right: number; lost: number; painted: number }
type Result = {
  first: Picture & { names: string[]; api: string; lowered: unknown[]; trace: Trace }
  filter: { hash: string; full: Change; safe: Change }
  view: Picture & { trace: Trace; look: string }
  atlas: Picture
  snapped: Picture
  outlined: Picture
  sparks: Picture
  before: Trace
  after: Trace
  figure: { boxes: number; bones: number; start: number; end: number; pose: Change; dent: Change; mark: Change }
  hashes: string[]
  leaks: { buffers: number; textures: number }
}

const forward = (trace: Trace) => trace.find((row) => row.node === 'forward')!.draws

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
let bridge: ReturnType<typeof installBridge>
let hashes: string[]
let edge: string

test.beforeAll(() => {
  test.setTimeout(240_000)
  bridge = installBridge()
  bridge.build()
  edge = JSON.parse(readFileSync(join(bridge.folder, 'extension.json'), 'utf8')).offers.nodes[0]
  hashes = JSON.parse(bridge.run('node', 'run.ts', 'on')).hashes
  expect(hashes).toHaveLength(300)
  expect(JSON.parse(bridge.run('bun', 'run.ts', 'on')).hashes).toEqual(hashes)
})
test.afterAll(() => bridge?.cleanup())

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' renders the outside fixture from installed packages', async ({ page }) => {
    test.setTimeout(180_000)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.route('https://bridge.test/**', (route) => {
      const path = new URL(route.request().url()).pathname.slice(1) || 'index.html'
      return route.fulfill({ path: join(bridge.folder, 'dist', path) })
    })
    await page.goto('https://bridge.test/')
    const result = await page.evaluate((backend) => {
      const entry = globalThis as typeof globalThis & { check(api: string): Promise<Result> }
      return entry.check(backend)
    }, api)
    expect(errors).toEqual([])
    const { first, filter, view, atlas, snapped, outlined, before, after, figure } = result
    expect(first.api).toBe(api)
    expect(first.names).toContain('sample')
    expect(first.trace).toContainEqual({ node: edge, draws: 1 })
    expect(first.green).toBeGreaterThan(100)
    expect(first.left).toBeGreaterThan(100)
    if (api === 'webgl2') expect(first.lowered).toContainEqual({ pass: 'lineScale', from: 1, to: 0.5, reason: edge })
    expect(filter.hash).not.toBe(first.hash)
    expect(Math.min(...filter.full.rows)).toBe(0)
    expect(Math.max(...filter.full.rows)).toBeGreaterThan(100)
    expect(filter.safe.rows).toEqual(filter.full.rows)
    expect(filter.safe.delta / filter.full.delta).toBeCloseTo(0.5, 1)
    expect(view.look).toBe('plain')
    expect(view.trace.some((row) => row.node.endsWith('/' + edge) && row.draws === 1)).toBe(true)
    expect(view.greenLeft).toBeGreaterThan(100)
    expect(view.left).toBe(0)
    expect(view.right).toBeGreaterThan(100)
    expect(atlas.colours).toBeGreaterThan(8)
    expect(snapped.colours).toBeGreaterThan(1)
    expect(snapped.colours).toBeLessThanOrEqual(8)
    expect(atlas.red).toBeGreaterThan(20)
    expect(atlas.green).toBeGreaterThan(20)
    expect(forward(after) - forward(before)).toBe(1)
    expect(outlined.hash).not.toBe(atlas.hash)
    expect(result.sparks.hash).not.toBe(first.hash)
    expect(figure).toMatchObject({ boxes: 6, bones: 5 })
    expect(figure.pose.left).toBeGreaterThan(50)
    expect(figure.dent.lost).toBeGreaterThan(10)
    expect(figure.dent.left).toBe(0)
    expect(figure.mark.painted).toBeGreaterThan(10)
    expect(figure.mark.left).toBe(0)
    expect(figure.end).toBe(figure.start)
    expect(result.leaks).toEqual({ buffers: 0, textures: 0 })
    expect(result.hashes).toEqual(hashes)
  })
