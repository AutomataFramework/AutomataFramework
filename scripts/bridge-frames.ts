import { chromium, webkit, type BrowserType } from '@playwright/test'
import { isDeepStrictEqual } from 'node:util'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { chromium3DLaunchOptions } from '../tests/lib/chromium-3d.ts'

type Trace = { node: string; draws: number }[]
type Change = { delta: number; rows: number[]; left: number; lost: number; painted: number }
type Result = {
  first: { hash: string; names: string[]; api: string; trace: Trace; green: number; left: number }
  filter: { hash: string; full: Change; safe: Change }
  view: { trace: Trace; look: string; greenLeft: number; left: number; right: number }
  atlas: { colours: number; hash: string; red: number; green: number }
  snapped: { colours: number }
  outlined: { hash: string }
  before: Trace
  after: Trace
  figure: { start: number; end: number; pose: Change; dent: Change; mark: Change }
  hashes: string[]
  leaks: { buffers: number; textures: number }
}

const draws = (trace: Trace) => trace.find((row) => row.node === 'forward')!.draws

function frameClaims(result: Result, look: string, edge: string, hashes: string[]) {
  const { first, filter, view, atlas, snapped, outlined, figure, leaks } = result
  return {
    B4:
      first.names.includes(look) &&
      first.trace.some((row) => row.node === edge && row.draws === 1) &&
      first.green > 100 &&
      first.left > 100,
    B5:
      filter.hash !== first.hash &&
      filter.full.delta > 0 &&
      isDeepStrictEqual(filter.safe.rows, filter.full.rows) &&
      Math.abs(filter.safe.delta / filter.full.delta - 0.5) < 0.05,
    B6:
      view.look !== look &&
      view.greenLeft > 100 &&
      view.left === 0 &&
      view.right > 100 &&
      view.trace.some((row) => row.node.endsWith('/' + edge) && row.draws === 1),
    B7: atlas.colours > 8 && snapped.colours > 1 && snapped.colours <= 8,
    B8:
      atlas.red > 20 &&
      atlas.green > 20 &&
      outlined.hash !== atlas.hash &&
      draws(result.after) - draws(result.before) === 1,
    B9: figure.pose.left > 50 && figure.start === figure.end && leaks.buffers === 0 && leaks.textures === 0,
    B10: figure.dent.lost > 10 && figure.dent.left === 0 && figure.mark.painted > 10 && figure.mark.left === 0,
    B13: hashes.length === 300 && isDeepStrictEqual(result.hashes, hashes),
  }
}

async function frames(engine: BrowserType, api: string) {
  const browser = await engine.launch(engine === chromium ? chromium3DLaunchOptions() : {})
  try {
    const page = await browser.newPage()
    let failed = false
    page.on('pageerror', () => {
      failed = true
    })
    page.on('console', (message) => {
      if (message.type() === 'error') failed = true
    })
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== 'https://bridge.test') return route.abort()
      return route.fulfill({ path: join(process.cwd(), 'dist', url.pathname.slice(1) || 'index.html') })
    })
    await page.goto('https://bridge.test/')
    const result = await page.evaluate((backend) => {
      const entry = globalThis as typeof globalThis & { check(api: string): Promise<Result> }
      return entry.check(backend)
    }, api)
    if (failed || result.first.api !== api) throw Error('Frame check failed.')
    return result
  } finally {
    await browser.close()
  }
}

if (import.meta.main) {
  const { id, offers } = JSON.parse(readFileSync('extension.json', 'utf8'))
  const hashes = JSON.parse(readFileSync(0, 'utf8'))
  const results = [
    await frames(chromium, 'webgl2'),
    await frames(chromium, 'webgpu'),
    await frames(webkit, 'webgl2'),
    await frames(webkit, 'webgpu'),
  ].map((result) => frameClaims(result, id, offers.nodes[0], hashes))
  const passed = Object.keys(results[0]!).filter((key) => results.every((row) => row[key as keyof typeof row]))
  process.stdout.write(JSON.stringify(passed))
}
