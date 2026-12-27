import { expect, test, type Page } from '@playwright/test'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { unzipSync } from 'fflate'
import { chromium3DLaunchOptions } from '../../../../tests/lib/chromium-3d.ts'
import { installStarters, packedGame, runPacked, starterFolder } from '../lib/export-starters.ts'
import type { Api } from '../../../shell/src/api/api.ts'

test.use({
  browserName: 'chromium',
  viewport: { width: 640, height: 360 },
  deviceScaleFactor: 1,
  launchOptions: chromium3DLaunchOptions(),
})
const walks = {
  '2d': [
    [80, 1, 0],
    [40, 0, 1],
    [80, -1, 0],
  ],
  '3d': [
    [16, 1, 0],
    [51, 0, -1],
    [32, 1, 0],
    [29, 0, 1],
    [64, -1, 0],
  ],
} as const
type Dimension = keyof typeof walks

let folder: string
test.beforeAll(async () => {
  test.setTimeout(240_000)
  folder = starterFolder()
  await installStarters(folder)
})
test.afterAll(() => {
  if (folder) rmSync(folder, { recursive: true, force: true, maxRetries: 3 })
})

async function play(page: Page, site: string, dimension: Dimension, isolated: boolean) {
  const headers = isolated
    ? {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      }
    : {}
  const host = 'http://localhost:4010'
  const source = 'http://localhost:4011/nested/'
  await page.route(host + '/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      headers,
      body:
        '<body style="margin:0"><iframe width="640" height="360" allow="cross-origin-isolated; fullscreen" src="' +
        source +
        '"></iframe>',
    }),
  )
  await page.route(source + '**', (route) =>
    route.fulfill({
      headers,
      path: join(site, new URL(route.request().url()).pathname.slice('/nested/'.length) || 'index.html'),
    }),
  )
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  async function open() {
    if (page.url() === 'about:blank') await page.goto(host)
    else await page.reload()
    const frame = page.frames().find((item) => item.url().startsWith(source))!
    await frame.waitForFunction(() => window['__automata']?.ready)
    if (dimension === '3d') await frame.getByRole('button', { name: /to try/i }).click()
    await frame.waitForFunction(() => {
      document.querySelector<HTMLButtonElement>('.automata-shell .modal button.primary')?.click()
      return window['__automata'].screen() === 'menu'
    })
    return frame
  }
  const frame = await open()
  expect(await frame.evaluate(() => window.crossOriginIsolated)).toBe(isolated)
  await frame.getByRole('button', { name: /new game/i }).click()
  await frame.waitForFunction(() => window['__automata'].state().tick > 1)
  await frame.evaluate(() => window['__automata'].send('pause'))
  await frame.waitForFunction(() => window['__automata'].screen() === 'pause')
  const saved = await frame.evaluate(() => window['__automata'].hash())
  await frame.getByRole('button', { name: 'Save', exact: true }).click()
  const slot = frame.getByRole('button', { name: /^Save 1/i })
  // Saving redraws the scene and reads the thumbnail synchronously, which can exceed 15 s on SwiftShader.
  await slot.click(dimension === '3d' ? { timeout: 60_000 } : {})
  await expect(slot).not.toContainText('Empty')
  const reloaded = await open()
  await reloaded.getByRole('button', { name: 'Continue', exact: true }).click()
  await reloaded.waitForFunction(() => window['__automata'].screen() === 'play')
  expect(await reloaded.evaluate(() => window['__automata'].loaded)).toBe(saved)
  await reloaded.evaluate(
    (steps) =>
      window['__automata'].feedRuns(steps.map(([ticks, x, y]) => [ticks, [{ down: [], sticks: { move: [x, y] } }]])),
    walks[dimension],
  )
  await reloaded.waitForFunction(() => window['__automata'].screen() === 'win', undefined, { timeout: 90_000 })
  await reloaded.getByRole('button', { name: 'Watch the replay' }).click()
  await reloaded.waitForFunction(() => (window['__automata'] as unknown as Api).replay()?.same === true, undefined, {
    timeout: 90_000,
  })
  expect(errors).toEqual([])
}

function compareArchives(game: string) {
  const script = `import { nodeFolder } from '@automataframework/tools'
    import { packZip } from '@automataframework/tools/sync'
    import {readFileSync} from 'node:fs'
    const packed=await packZip(nodeFolder('dist'),'unpacked')
    if (!readFileSync('dist/itch/game.zip').equals(packed)) throw Error('Zip bytes differ')`
  for (const engine of ['node', 'bun'])
    for (const TZ of ['Asia/Tokyo', 'America/Los_Angeles'])
      runPacked(game, engine, engine === 'node' ? ['--input-type=module', '-e', script] : ['-e', script], { TZ })
}

for (const dimension of ['2d', '3d'] as const) {
  test.describe(dimension, () => {
    let game: string
    test.beforeAll(() => {
      test.setTimeout(240_000)
      const made = packedGame(folder, dimension)
      game = made.game
      // The shell records rounds only in games that offer a replay button.
      const screenFile = join(game, 'public/screens/win.json')
      const win = JSON.parse(readFileSync(screenFile, 'utf8'))
      win.items.push({
        type: 'button',
        id: 'watch-replay',
        label: 'watchReplay',
        does: 'watch-replay',
        when: 'has-replay',
      })
      writeFileSync(screenFile, JSON.stringify(win, null, 2) + '\n')
      const original = readFileSync(join(game, 'public/automata.json'))
      const reports = ['web', 'itch'].map((target) =>
        JSON.parse(runPacked(game, 'node', [made.tools, 'export', target])),
      )
      expect(reports[0].contentHash).toBe(reports[1].contentHash)
      expect(readFileSync(join(game, 'public/automata.json'))).toEqual(original)
      const files = unzipSync(readFileSync(reports[1].package.path))
      expect(files['index.html']).toBeDefined()
      const manifest = JSON.parse(new TextDecoder().decode(files['automata.json']))
      for (const row of [...manifest.content, ...manifest.assets]) expect(files[row.path]).toBeDefined()
      const scripts = Object.entries(files)
        .filter(([path]) => path.endsWith('.js'))
        .map(([, bytes]) => bytes)
      const size = scripts.reduce((total, bytes) => total + bytes.length, 0)
      expect(size).toBeGreaterThan(0)
      if (dimension === '2d') expect(size).toBeLessThanOrEqual(3_605_000)
      for (const script of scripts)
        expect(/jsimgui:|GImGui|develop\.monitors/.test(new TextDecoder().decode(script))).toBe(false)
      for (const [path, bytes] of Object.entries(files)) {
        const outputFile = join(game, 'dist/unpacked', path)
        mkdirSync(dirname(outputFile), { recursive: true })
        writeFileSync(outputFile, bytes)
      }
      if (dimension === '2d') compareArchives(game)
    })
    for (const target of ['web', 'itch'])
      for (const isolated of [false, true]) {
        test(
          'A-31b packed ' + target + ' saves, reloads and replays in a cross-origin frame, isolation ' + isolated,
          async ({ page }) => {
            test.setTimeout(210_000)
            await play(page, join(game, 'dist', target === 'web' ? 'web' : 'unpacked'), dimension, isolated)
          },
        )
      }
  })
}
