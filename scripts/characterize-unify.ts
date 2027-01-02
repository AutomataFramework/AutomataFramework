import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium, type Browser } from '@playwright/test'
import { serve } from '../packages/shell/tests/lib/test-game.ts'
import { chromium3DLaunchOptions } from '../tests/lib/chromium-3d.ts'
import { games, withBuild } from './characterization/games.ts'
import { bakedSkyFrame } from './characterization/baked-sky.ts'
import { compare } from './characterization/compare.ts'
import { capture, prepare, views, type View } from './characterization/unify.ts'

async function visit(browser: Browser, url: string, backend: string, view: View) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
  try {
    await prepare(page, backend)
    return await capture(page, url + view.game + '/', backend, view)
  } finally {
    await page.close()
  }
}

async function record(url: string) {
  const browser = await chromium.launch(chromium3DLaunchOptions(process.platform, ''))
  const frames: Record<string, unknown> = {}
  const graphs: Record<string, unknown> = {}
  const supplement = () => ({
    chromium: browser.version(),
    frames: {} as Record<string, unknown>,
    graphs: {} as Record<string, unknown>,
  })
  const coplanar = supplement()
  const corners = supplement()
  const glass = supplement()
  const additions = new Map([
    ['coplanar', { unit: 'M4B.3e', target: coplanar }],
    ['corners', { unit: 'M4B.7g', target: corners }],
    ['tinted-glass', { unit: 'M4B.2f', target: glass }],
  ])
  try {
    const scenes = views(games().filter((name) => name !== 'starter' && name !== 'shell'))
    for (const view of scenes) {
      for (const backend of ['webgpu', 'webgl2']) {
        console.log(backend, view.game, view.look, view.variant ?? '')
        // oxlint-disable-next-line no-await-in-loop -- use one GPU at a time.
        const results = await visit(browser, url, backend, view)
        for (const { name, frame, graph } of results) {
          const { target, unit } = additions.get(view.game) ?? { target: { frames, graphs }, unit: 'U1a' }
          target.frames[name] = { status: 'provisional', unit, ...frame }
          target.graphs[name] = graph
        }
      }
    }
    return {
      frames: { chromium: browser.version(), frames },
      graphs: { graphs },
      coplanar,
      corners,
      'tinted-glass': glass,
    }
  } finally {
    await browser.close()
  }
}

const flags = process.argv.slice(2)
if (flags.some((flag) => flag !== '--record' && flag !== '--three'))
  throw Error('Use --record, --three or no arguments')
const write = flags.includes('--record')
const runs = flags.includes('--three') ? 3 : 1
await withBuild(async (directory) => {
  const server = await serve(directory)
  try {
    let reference
    for (let run = 1; run <= runs; run++) {
      // oxlint-disable-next-line no-await-in-loop -- launch a fresh browser for each sequential comparison.
      const results = await record(server.url)
      if (reference) compare('unify', reference, results)
      else reference = results
      for (const [section, value] of Object.entries(results)) {
        const path = 'tests/characterization/' + section + '-unify.snap'
        if (write && run !== runs) continue
        const expected = write && !existsSync(path) ? {} : JSON.parse(readFileSync(path, 'utf8'))
        for (const name of Object.keys(expected.frames ?? {})) {
          const prior = expected.frames[name]
          const sky = bakedSkyFrame(name, prior)
          if (!sky || !('frames' in value)) continue
          const replacement = { status: prior.status, unit: prior.unit, ...sky }
          if (write) {
            compare(name, replacement, value.frames[name])
            value.frames[name] = prior
          } else expected.frames[name] = replacement
        }
        if (write) writeFileSync(path, JSON.stringify(value, null, 2) + '\n')
        else compare(section, expected, value)
        console.log(run, section, write && run === runs ? 'recorded' : 'matched')
      }
    }
  } finally {
    await server.close()
  }
}, true)
