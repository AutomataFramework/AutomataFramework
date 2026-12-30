// Two real browsers play Slipfloe through the lobby, against the same room server that `pnpm server` starts.
//   pnpm build && node playtest.ts [chromium|firefox|webkit] [chromium|firefox|webkit] [--part=match|line|reload|knock]
//     [--late=60] [--ticks=1500] [--site=dist]
// Each part has a room server of its own, so parts can run side by side. Prints what it saw as JSON, leaves pictures in
// .playtest/ and fails when the two pages disagree.
// oxlint-disable no-await-in-loop -- one step after another, as a player takes them
import { strict as assert } from 'node:assert'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import type { Play as Recording } from '@automataframework/core'
import { startRoomServer } from '@automataframework/rooms'
import { type Page, chromium, expect, firefox, webkit } from '@playwright/test'
import { preview } from 'vite'
import { endOf, wildInputs } from './tests/play.ts'

const engines = { chromium, firefox, webkit }
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    part: { type: 'string', default: 'match' },
    late: { type: 'string', default: '60' },
    ticks: { type: 'string', default: '1500' },
    site: { type: 'string', default: 'dist' },
  },
})
const names = [positionals[0] ?? 'chromium', positionals[1] ?? positionals[0] ?? 'chromium'] as (keyof typeof engines)[]
const pictures = join(import.meta.dirname, '.playtest', `${names.join('-')}-${values.part}`)
mkdirSync(pictures, { recursive: true })

type End = { tick: number; hash: string }
type Port = {
  send(event: string): void
  screen(): string
  state(): { tick: number; game: { scores: number[]; round: number; shoves: number; held: boolean } }
  feedRuns(runs: [number, unknown][]): void
  online: {
    hashes(): End[]
    rollbacks(): number
    recordAt(tick: number): void
    recording(): Recording | undefined
    nudge(): void
  }
}
declare global {
  interface Window {
    port: Port
  }
}

const said: string[] = []
const report: Record<string, unknown> = { browsers: names, part: values.part, lateMs: Number(values.late) }
const server = await startRoomServer({ port: 0, delayMs: Number(values.late) })
const site = await preview({
  root: import.meta.dirname,
  logLevel: 'error',
  build: { outDir: values.site },
  preview: { port: 0, host: '127.0.0.1' },
})
const address = site.resolvedUrls!.local[0]!
const browsers = await Promise.all(
  names.map((name) => engines[name].launch(name === 'chromium' ? { args: ['--use-angle=metal'] } : {})),
)

async function sitDown(place: number) {
  const context = await browsers[place]!.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await context.newPage()
  const who = `${names[place]} ${place + 1}`
  page.on('console', (line) => void (/error|warning/.test(line.type()) && said.push(`${who}: ${line.text()}`)))
  page.on('pageerror', (error) => void said.push(`${who} threw: ${error.message}`))
  await page.addInitScript(() => {
    Object.defineProperty(window, 'port', { get: () => Reflect.get(window, '__automata') })
    const kept = JSON.stringify({ languagePicked: true, flashSeen: true, language: 'en' })
    if (!localStorage.getItem('automata:slipfloe:settings')) localStorage.setItem('automata:slipfloe:settings', kept)
  })
  // The game's own file names the server that `pnpm server` starts. Here every run has its own.
  await page.route('**/config/online*.json', async (route) => {
    const file = await (await route.fetch()).json()
    await route.fulfill({ json: { ...file, server: `http://127.0.0.1:${server.port}` } })
  })
  await page.goto(address)
  await openMenu(page)
  return page
}
/** A computer with no graphics card is first told that the game may run slowly. */
async function openMenu(page: Page) {
  const menu = page.getByRole('button', { name: 'Multiplayer', exact: true })
  const slow = page.getByRole('button', { name: 'OK', exact: true })
  await expect(menu.or(slow)).toBeVisible({ timeout: 20_000 })
  if (await slow.isVisible()) await slow.click()
  await expect(menu).toBeVisible()
}
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
const notice = (page: Page, name: string) => page.locator(`[data-notice="${name}"]`)
const tickOf = (page: Page) => page.evaluate(() => window.port.state().tick)
const shoot = (page: Page, name: string) => page.screenshot({ path: join(pictures, `${name}.png`) })

/** Every confirmed hash each page has shown so far, by tick. */
const seen = [new Map<number, string>(), new Map<number, string>()]
async function compare(pages: Page[]) {
  for (const [place, page] of pages.entries())
    for (const { tick, hash } of await page.evaluate(() => window.port.online.hashes())) seen[place]!.set(tick, hash)
  const shared = [...seen[0]!.keys()].filter((tick) => seen[1]!.has(tick))
  return { shared, split: shared.filter((tick) => seen[0]!.get(tick) !== seen[1]!.get(tick)) }
}
const together = async (pages: Page[], after: number) =>
  expect
    .poll(async () => (await compare(pages)).shared.filter((tick) => tick > after).length, { timeout: 30_000 })
    .toBeGreaterThan(1)

const parts: Record<string, (pages: [Page, Page], code: string) => Promise<void>> = {
  async match(pages) {
    const [one, other] = pages
    // First by hand: the first penguin winds up with the real keys and shoves the other one into the sea.
    await expect.poll(() => tickOf(one), { timeout: 15_000 }).toBeGreaterThan(95)
    await one.keyboard.down('Space')
    await one.waitForTimeout(1400)
    await shoot(one, 'wind-up')
    await one.keyboard.up('Space')
    await shoot(other, 'slide')
    const scores = () => other.evaluate(() => window.port.state().game.scores)
    await expect.poll(scores, { timeout: 20_000 }).toEqual([1, 0])
    report.byHand = 'the first penguin won round 1 with the keyboard, and the second page saw it'

    // Then a long wild match, with the uneven numbers a real stick gives.
    const ticks = Number(values.ticks)
    const end = Math.ceil(((await tickOf(one)) + ticks) / 30) * 30
    for (const [place, page] of pages.entries()) {
      const runs = wildInputs(place + 21, ticks + 300).map((inputs) => [1, [inputs[place]]] as [number, unknown])
      await page.evaluate(
        ([at, fed]) => {
          window.port.online.recordAt(at)
          window.port.feedRuns(fed)
        },
        [end, runs] as const,
      )
    }
    while ((await tickOf(one)) < end + 60) {
      await compare(pages)
      await one.waitForTimeout(3000)
    }
    const { shared, split } = await compare(pages)
    const recordings = await Promise.all(pages.map((page) => page.evaluate(() => window.port.online.recording())))
    const { round, shoves } = await one.evaluate(() => window.port.state().game)
    const rollbacks = await Promise.all(pages.map((page) => page.evaluate(() => window.port.online.rollbacks())))
    report.wild = { ticks, hashesCompared: shared.length, split, rollbacks, round, shoves }
    assert.deepEqual(split, [])
    assert.ok(recordings[0], 'the first page has no recording')
    assert.deepEqual(recordings[0], recordings[1])
    assert.equal(await endOf(recordings[0]), recordings[0].end.hash)
    report.replay = `Node plays the recording to the same end, ${recordings[0].end.hash}`
    for (const [width, height] of [
      [390, 844],
      [844, 390],
      [1280, 720],
    ] as const) {
      await one.setViewportSize({ width, height })
      await one.waitForTimeout(500)
      await shoot(one, `${width}x${height}`)
    }
  },

  /** The line drops, the floe waits, and the player comes back to the same match. */
  async line(pages) {
    const [one, other] = pages
    await together(pages, 60)
    await other.context().setOffline(true)
    await expect(notice(one, 'onlineLostLine')).toBeVisible({ timeout: 15_000 })
    await expect(notice(other, 'onlineYouLostLine')).toBeVisible({ timeout: 15_000 })
    const held = () => one.evaluate(() => window.port.state().game.held)
    await expect.poll(held, { timeout: 15_000 }).toBe(true)
    await shoot(one, 'line-lost')
    await shoot(other, 'line-lost-away')
    await other.context().setOffline(false)
    await expect(notice(one, 'onlineBack')).toBeVisible({ timeout: 20_000 })
    await together(pages, await tickOf(one))
    assert.deepEqual((await compare(pages)).split, [])
    report.line = 'came back to the same match'
  },

  /** The player's tab reloads and types the code again. */
  async reload([one, other], code) {
    await expect.poll(() => tickOf(one), { timeout: 15_000 }).toBeGreaterThan(60)
    await other.reload()
    await openMenu(other)
    await press(other, 'Multiplayer')
    await other.locator('.choices button').filter({ hasText: 'Join a room' }).click()
    await other.keyboard.type(code)
    await other.waitForTimeout(4000)
    report.reload = {
      screen: await other.evaluate(() => window.port.screen()),
      words: await other.locator('.automata-shell').innerText(),
      theOtherPlayerSees: await one.locator('[data-notice]').allInnerTexts(),
    }
    await shoot(other, 'reload')
    await shoot(one, 'reload-other')
  },

  /** One page's state is knocked out on purpose, so the framework has something to notice. */
  async knock(pages) {
    const [one, other] = pages
    await together(pages, 60)
    const before = said.length
    const at = await tickOf(other)
    await other.evaluate(() => window.port.online.nudge())
    await expect(notice(one, 'onlineSplit')).toBeVisible({ timeout: 15_000 })
    await shoot(one, 'split')
    const words = await notice(one, 'onlineSplit').innerText()
    await expect(notice(one, 'onlineTogether')).toBeVisible({ timeout: 15_000 })
    report.knock = { at, words, console: said.slice(before) }
    const mended = await tickOf(one)
    await together(pages, mended)
    assert.deepEqual(
      (await compare(pages)).split.filter((tick) => tick > mended),
      [],
    )
    report.afterKnock = 'both pages agree again'
  },
}

try {
  const pages = [await sitDown(0), await sitDown(1)]
  const [one, other] = pages as [Page, Page]
  await shoot(one, 'menu')
  for (const page of pages) await press(page, 'Multiplayer')
  await one.locator('.choices button').filter({ hasText: 'Make a room' }).click()
  await expect(one.locator('.room h1')).toHaveText(/^[A-Z2-9]{4}$/)
  const code = (await one.locator('.room h1').innerText()).trim()
  await other.locator('.choices button').filter({ hasText: 'Join a room' }).click()
  await other.keyboard.type(code)
  await expect(one.locator('.room p')).toHaveText('0 of 2 ready')
  await shoot(one, 'lobby')
  for (const page of pages) await press(page, 'Ready')
  for (const page of pages)
    await expect.poll(() => page.evaluate(() => window.port.screen()), { timeout: 15_000 }).toBe('play')

  await parts[values.part]!(pages as [Page, Page], code)
} catch (error) {
  process.exitCode = 1
  report.failed = String(error)
  const open = browsers.flatMap((browser) => browser.contexts().flatMap((context) => context.pages()))
  for (const [place, page] of open.entries()) await shoot(page, `failed-${place + 1}`)
} finally {
  report.said = said
  console.log(JSON.stringify(report, undefined, 2))
  await Promise.all(browsers.map((browser) => browser.close()))
  await site.close()
  await server.close()
}
