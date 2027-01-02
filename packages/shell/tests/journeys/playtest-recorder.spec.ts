import { expect, test, webkit, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import type { PlaytestPack } from '../../src/playtest/pack.ts'
import { ratio, toRgb } from '../lib/contrast.ts'
import { frames, open, screenIs } from '../lib/fixture.ts'
import { buildTestGame, oneAtATime, serve } from '../lib/test-game.ts'

const overlay = '[data-automata-playtest]'
const query = '?playtest=1'

async function bothEngines(phone: Page, check: (page: Page) => Promise<void>) {
  const browser = await webkit.launch()
  try {
    const computer = await browser.newPage({
      hasTouch: false,
      isMobile: false,
      deviceScaleFactor: 1,
      viewport: { width: 1280, height: 720 },
    })
    await Promise.all([check(phone), check(computer)])
  } finally {
    await browser.close()
  }
}

async function absent(page: Page) {
  expect(await page.evaluate(() => Reflect.get(window['__automata'], 'playtest'))).toBeUndefined()
  await expect(page.locator(overlay)).toHaveCount(0)
}

async function endCard(page: Page, outcome: string) {
  await screenIs(page, outcome)
  const card = page.locator('section.screen > [data-automata-playtest=card]:last-child')
  await expect(card).toHaveText('Save')
  await expect(page.locator(overlay)).toHaveCount(1)
  await expect(card.locator('button')).toHaveCount(1)
  await expect(page.locator('[role=radiogroup], [role=radio]')).toHaveCount(0)
  const save = card.getByRole('button', { name: 'Save', exact: true })
  await save.click({ trial: true })
  const colours = await save.evaluate((button) => {
    const style = getComputedStyle(button)
    return [style.color, style.backgroundColor] as const
  })
  expect(ratio(toRgb(colours[0]), toRgb(colours[1]))).toBeGreaterThanOrEqual(4.5)
  const bounds = await save.boundingBox()
  expect(bounds!.width).toBeGreaterThanOrEqual(44)
  expect(bounds!.height).toBeGreaterThanOrEqual(44)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  await page.screenshot({ scale: 'css', path: test.info().outputPath(`${page.viewportSize()!.width}-${outcome}.png`) })
  return save
}

async function play(page: Page, url: string) {
  await page.addInitScript(() =>
    localStorage.setItem('automata:test-game:settings', JSON.stringify({ frameCounter: true })),
  )
  await open(page, url)
  await absent(page)
  await open(page, url, query)
  await page.evaluate(() => window['__automata'].send('skip'))
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  const save = page.locator('[data-automata-playtest=corner]').getByRole('button', { name: 'Save' })
  await expect(save).toBeVisible()
  await expect(page.locator('.fps')).toBeVisible()
  if (page.viewportSize()!.width === 360)
    await expect(page.locator('[data-part=stick], .touch button').first()).toBeVisible()
  await expect(page.locator('.hud .chip').first()).toBeVisible()
  await frames(page, 3)
  const bounds = await save.boundingBox()
  expect(bounds).toMatchObject({ width: 44, height: 44 })
  const dot = await save.evaluate((button) => {
    const style = getComputedStyle(button, '::after')
    return { fill: style.backgroundColor, ring: style.boxShadow }
  })
  const ring = dot.ring.match(/rgb\([^)]+\)/)?.[0]
  expect(ring).toBeDefined()
  expect(ratio(toRgb(dot.fill), toRgb(ring!))).toBeGreaterThanOrEqual(3)
  const overlaps = await save.evaluate((button) => {
    const rect = button.getBoundingClientRect()
    return [...document.querySelectorAll('.hud .chip, .fps, .touch button, [data-part=hud] button')]
      .filter((part) => {
        const box = part.getBoundingClientRect()
        return box.right > rect.left && box.left < rect.right && box.top < rect.bottom && box.bottom > rect.top
      })
      .map((part) => part.outerHTML.slice(0, 100))
  })
  expect(overlaps).toEqual([])
  await page.screenshot({ scale: 'css', path: test.info().outputPath(`${page.viewportSize()!.width}-play.png`) })
  const during = page.waitForEvent('download')
  await save.click()
  const partial: PlaytestPack = JSON.parse(readFileSync(await (await during).path(), 'utf8'))
  expect(partial.attempts[0]!.end.outcome).toBeNull()
  expect(partial.attempts[0]!.end.hash).toBeTruthy()
  await page.evaluate(() =>
    window['__automata'].feedRuns([[95, [{ down: ['pointer'], sticks: { pointer: [300, 160] } }]]]),
  )
  await endCard(page, 'lose')
  await page.getByRole('button', { name: 'Try again', exact: true }).click()
  await screenIs(page, 'play')
  await expect(save).toBeVisible()
  await page.evaluate(() =>
    window['__automata'].feedRuns([
      [60, [{ down: ['pointer'], sticks: { pointer: [420, 250] } }]],
      [100, [{ down: ['pointer'], sticks: { pointer: [520, 90] } }]],
    ]),
  )
  const button = await endCard(page, 'win')
  const snapshot = await page.evaluate(() => {
    const api = Reflect.get(window['__automata'], 'playtest') as { pack(): PlaytestPack }
    return { keys: Object.keys(api), pack: api.pack(), hash: window['__automata'].hash() }
  })
  expect(snapshot.keys).toEqual(['pack'])
  const { pack } = snapshot
  expect(pack).toMatchObject({ format: 1, kind: 'playtestPack', game: 'test-game' })
  expect(pack.attempts.map((attempt) => attempt.end.outcome)).toEqual(['lose', 'win'])
  const [loss, win] = pack.attempts
  expect(loss!.signals.restartMilliseconds).toBeGreaterThan(0)
  expect(Object.keys(loss!.signals).toSorted()).toEqual(['confusionPauses', 'quit', 'restartMilliseconds'])
  expect(win!.end.hash).toBe(snapshot.hash)
  expect(win!.from).toBe('state')
  const restored = JSON.parse(gunzipSync(Buffer.from(win!.state!, 'base64')).toString())
  expect(restored.game.score).toBe(1)
  expect(restored.tick + win!.runs!.reduce((sum, [ticks]) => sum + ticks, 0)).toBe(win!.end.tick)
  const download = page.waitForEvent('download')
  await button.click()
  const file = await download
  expect(file.suggestedFilename()).toBe(`test-game-${win!.seed}.playtest.json`)
  const bytes = readFileSync(await file.path())
  expect(bytes.byteLength).toBeLessThan(10240)
  expect(JSON.parse(bytes.toString())).toEqual(pack)
}

test('V-6 saves a loss and a checkpoint retry win locally with one Save button', async ({ page }) => {
  const before = process.env.AUTOMATA_PLAYTEST
  process.env.AUTOMATA_PLAYTEST = '1'
  const built = await buildTestGame().finally(() => {
    if (before === undefined) delete process.env.AUTOMATA_PLAYTEST
    else process.env.AUTOMATA_PLAYTEST = before
  })
  const server = await serve(built)
  try {
    await bothEngines(page, (target) => play(target, server.url))
  } finally {
    await server.close()
    rmSync(dirname(built), { recursive: true, force: true })
  }
})

async function production(page: Page, path: string) {
  const marker = /playtest|recorder-|confusionPauses|restartMilliseconds/i
  for (const file of readdirSync(path, { recursive: true, withFileTypes: true })) {
    expect(file.name).not.toMatch(marker)
    if (file.isFile()) expect(readFileSync(join(file.parentPath, file.name), 'utf8'), file.name).not.toMatch(marker)
  }
  const server = await serve(path)
  try {
    await bothEngines(page, async (target) => {
      await open(target, server.url, query)
      await target.getByRole('button', { name: /new game/i }).click()
      await screenIs(target, 'play')
      await absent(target)
    })
  } finally {
    await server.close()
  }
}

// Exercise the public CLIs against the packages declared by a freshly generated game.
function run(cwd: string, command: string, args: string[], enabled = false) {
  const env = { ...process.env, NODE_PATH: '', AUTOMATA_PLAYTEST: enabled ? '1' : '0' }
  const pnpm = process.env['npm_execpath']
  const options = { cwd, env, timeout: 90000, stdio: 'pipe' as const }
  if (command === 'pnpm' && pnpm?.includes('pnpm')) execFileSync('node', [pnpm, ...args], options)
  else if (process.platform === 'win32') execFileSync('cmd.exe', ['/d', '/c', command, ...args], options)
  else execFileSync(command, args, options)
}

async function installGame(folder: string) {
  const game = join(folder, 'my-game')
  const root = process.cwd()
  await oneAtATime(join(root, 'node_modules/.automata-export-build-lock'), async () => {
    const starter = ['--filter', 'create-automata']
    run(root, 'pnpm', [...starter, 'build'])
    run(root, 'pnpm', [...starter, 'exec', 'node', 'dist/bin.js', game, '--2d', '--no-team'])
    const manifest = join(game, 'package.json')
    const project = JSON.parse(readFileSync(manifest, 'utf8'))
    const filters = Object.keys(project.dependencies).flatMap((name) => ['--filter', name + '...'])
    run(root, 'pnpm', [...filters, '--if-present', 'build'])
    run(root, 'pnpm', [...filters, '-r', 'pack', '--pack-destination', folder])
    const overrides = Object.fromEntries(
      readdirSync(folder)
        .filter((file) => file.endsWith('.tgz'))
        .map((file) => [
          file.replace(/-\d+\.\d+\.\d+.*$/, '').replace(/^automataframework-/, '@automataframework/'),
          'file:../' + file,
        ]),
    )
    writeFileSync(manifest, JSON.stringify({ ...project, pnpm: { overrides } }))
  })
  run(game, 'pnpm', ['install', '--offline=false', '--prefer-offline', '--ignore-scripts'])
  return game
}

test('V-7 excludes the recorder from the built and exported 2D starter', async ({ page }) => {
  test.setTimeout(300000)
  const folder = mkdtempSync(join(tmpdir(), 'playtest-game-'))
  try {
    const game = await installGame(folder)
    run(game, 'npm', ['run', 'build'])
    await production(page, join(game, 'dist'))
    run(game, 'pnpm', ['exec', 'automata', 'export', 'web'], true)
    await production(page, join(game, 'dist/web'))
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
