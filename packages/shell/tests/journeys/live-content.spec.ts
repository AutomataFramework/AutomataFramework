// Step 9 criteria 8 and 9: a game being made (`npm run dev`) takes a changed content file live, with no page load, and
// a file with a mistake shows the card "A file has a mistake" over the game, which plays on with the last good file.
// Runs on the computer only: a person makes a game on a computer, and it needs Vite's dev server (its own project).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { devGame } from '../lib/live-game.ts'
import { expect, open, reopened, screenIs, test as base } from '../lib/fixture.ts'

type Live = { dir: string; url: string; close(): Promise<void> }
const test = base.extend<{ live: Live }>({
  // A fresh copy for each journey, so one journey's changed files never reach the next.
  // oxlint-disable-next-line no-empty-pattern -- Playwright reads the fixtures a function wants from its first argument
  live: async ({}, use) => {
    const live = await devGame()
    await use(live)
    await live.close()
  },
})

type Level = { format: number; id: string; kind: string; stars: [number, number][]; seconds: number }
const levelPath = (live: Live): string => join(live.dir, 'public/content/level.json')
const level = (live: Live): Level => JSON.parse(readFileSync(levelPath(live), 'utf8')) as Level
/** Saves the level file the way an editor does, written out whole and pretty. */
const saveLevel = (live: Live, text: string): void => writeFileSync(levelPath(live), text)
const pretty = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`

/**
 * Opens the game and leaves a mark on the page: it is still there unless the page was loaded again. Gives back how many
 * changes the dev server has sent the page so far.
 */
async function openMarked(page: Page, live: Live): Promise<() => number> {
  let changes = 0
  page.on('websocket', (socket) =>
    socket.on('framereceived', ({ payload }) => {
      if (String(payload).includes('automata:content')) changes += 1
    }),
  )
  await open(page, live.url)
  await page.evaluate(() => Object.assign(window, { liveMark: 'still here' }))
  // Past the splash, as a person who presses a key does.
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  return () => changes
}
async function markKept(page: Page): Promise<boolean> {
  try {
    return await page.evaluate(() => (window as { liveMark?: string }).liveMark === 'still here')
  } catch (error) {
    if (error instanceof Error && error.message.includes('Execution context was destroyed')) return false
    throw error
  }
}

/** Where the stars of the game in play are, from its entities. */
const stars = (page: Page): Promise<[number, number][]> =>
  page.evaluate(() =>
    ((window['__automata'].state().entities ?? []) as { star?: unknown; position2D?: { x: number; y: number } }[])
      .filter((thing) => thing.star !== undefined && thing.position2D !== undefined)
      .map((thing) => [thing.position2D?.x ?? 0, thing.position2D?.y ?? 0] as [number, number]),
  )
const ticks = (page: Page): Promise<number> => page.evaluate(() => window['__automata'].stats().ticks)

const card = (page: Page) => page.getByRole('alert').filter({ hasText: 'A file has a mistake' })

test('a level changed on the menu is the one New game plays, with no page load', async ({ page, live }) => {
  const changes = await openMarked(page, live)
  const moved = { ...level(live), stars: [[100, 100] as [number, number], ...level(live).stars.slice(1)] }
  saveLevel(live, pretty(moved))
  // The change arrives over the dev server within 2 s; New game then starts from the new file.
  await expect.poll(changes, { timeout: 2000 }).toBe(1)
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  await expect.poll(() => stars(page)).toContainEqual([100, 100])
  expect(await markKept(page)).toBe(true)
})

test('a star moved in play is where the file says within 2 s, the tick goes on, and the page is not loaded again', async ({
  page,
  live,
}) => {
  await openMarked(page, live)
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  const before = await ticks(page)
  const moved = { ...level(live), stars: [[100, 100] as [number, number], ...level(live).stars.slice(1)] }
  saveLevel(live, pretty(moved))
  await expect.poll(() => stars(page), { timeout: 2000 }).toContainEqual([100, 100])
  expect(await ticks(page)).toBeGreaterThan(before)
  expect(await markKept(page)).toBe(true)
})

/** Hides or shows the page the way a phone closing or opening it does: `document.hidden` and the event that says so. */
const setHidden = (page: Page, hidden: boolean): Promise<void> =>
  page.evaluate((now) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => now })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)

test('a change saved while the page is hidden is taken once it shows again and play goes on', async ({
  page,
  live,
}) => {
  await openMarked(page, live)
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  await setHidden(page, true)
  await screenIs(page, 'pause')
  const moved = { ...level(live), stars: [[100, 100] as [number, number], ...level(live).stars.slice(1)] }
  saveLevel(live, pretty(moved))
  await setHidden(page, false)
  await page.evaluate(() => window['__automata'].send('resume'))
  await screenIs(page, 'play')
  await expect.poll(() => stars(page), { timeout: 2000 }).toContainEqual([100, 100])
  expect(await markKept(page)).toBe(true)
})

test('a file with a mistake shows the card while the game plays on; fixed, the card goes and the change is taken', async ({
  page,
  live,
}) => {
  const changes = await openMarked(page, live)
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  const good = level(live)
  // A comma left out: a mistake in any game, whatever kinds it writes down.
  const broken = pretty(good).replace('"kind": "level",', '"kind": "level"')
  saveLevel(live, broken)
  await expect(card(page)).toBeVisible({ timeout: 2000 })
  // The parser stops at the next name, on the line after the missing comma.
  const line = broken.split('\n').findIndex((text) => text.includes('"stars"')) + 1
  await expect(card(page)).toContainText(`content/level.json, line ${line}`)
  await expect(card(page)).toContainText('The game keeps the last good file.')
  // A second notification of the same mistake must leave the alert in place.
  const alert = await card(page).elementHandle()
  const sent = changes()
  saveLevel(live, broken + '\n')
  await expect.poll(changes, { timeout: 2000 }).toBeGreaterThan(sent)
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  expect(await alert.evaluate((element) => element.isConnected)).toBe(true)
  // The card takes no focus: the game still plays under it.
  const during = await ticks(page)
  await expect.poll(() => ticks(page)).toBeGreaterThan(during)
  expect(await page.evaluate(() => document.activeElement?.closest('[role=alert]') ?? null)).toBeNull()
  saveLevel(live, pretty({ ...good, stars: [[100, 100], ...good.stars.slice(1)] }))
  await expect(card(page)).toBeHidden({ timeout: 2000 })
  expect(await markKept(page)).toBe(true)
})

test('an editor that saves in two writes: the half file shows the card, the whole one takes it away', async ({
  page,
  live,
}) => {
  await openMarked(page, live)
  const whole = pretty(level(live))
  saveLevel(live, whole.slice(0, Math.floor(whole.length / 2)))
  await expect(card(page)).toBeVisible({ timeout: 2000 })
  saveLevel(live, whole)
  await expect(card(page)).toBeHidden({ timeout: 2000 })
  expect(await markKept(page)).toBe(true)
})

test('the card sits whole at the bottom of the game, clear of the HUD and the pause button; its cross closes it', async ({
  page,
  live,
}) => {
  await openMarked(page, live)
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  saveLevel(live, pretty(level(live)).replace('"kind": "level",', '"kind": "level"'))
  await expect(card(page)).toBeVisible({ timeout: 2000 })
  const box = await page.locator('[data-automata="box"]').boundingBox()
  const shown = await card(page).boundingBox()
  if (!box || !shown) throw new Error('The game box or the card has no place on the page.')
  expect(shown.x).toBeGreaterThanOrEqual(box.x)
  expect(shown.y).toBeGreaterThanOrEqual(box.y)
  expect(shown.x + shown.width).toBeLessThanOrEqual(box.x + box.width)
  expect(shown.y + shown.height).toBeLessThanOrEqual(box.y + box.height)
  for (const part of [page.locator('.hud .chip').first(), page.getByRole('button', { name: 'Pause', exact: true })]) {
    // oxlint-disable-next-line no-await-in-loop -- one part at a time
    const other = await part.boundingBox()
    if (!other) continue
    const apart =
      other.x + other.width <= shown.x ||
      shown.x + shown.width <= other.x ||
      other.y + other.height <= shown.y ||
      shown.y + shown.height <= other.y
    expect(apart).toBe(true)
  }
  const cross = card(page).getByRole('button', { name: 'Close', exact: true })
  const crossBox = await cross.boundingBox()
  expect(crossBox?.width ?? 0).toBeGreaterThanOrEqual(44)
  expect(crossBox?.height ?? 0).toBeGreaterThanOrEqual(44)
  await cross.click()
  await expect(card(page)).toBeHidden()
})

test('a changed screen file loads the page again, as a words file does', async ({ page, live }) => {
  await openMarked(page, live)
  const menuPath = join(live.dir, 'public/screens/menu.json')
  writeFileSync(menuPath, `${readFileSync(menuPath, 'utf8')}\n`)
  await expect.poll(() => markKept(page), { timeout: 5000 }).toBe(false)
  await reopened(page)
})

/** True when two boxes share no pixel. */
const apart = (a: { x: number; y: number; width: number; height: number }, b: typeof a): boolean =>
  b.x + b.width <= a.x || a.x + a.width <= b.x || b.y + b.height <= a.y || a.y + a.height <= b.y

// Critic A, I1, I2 and R1: the card rises above or sits between the touch controls, and Bigger text grows its words
// where the box has room (not in the 212 px box, whose HUD row it would reach). In Spanish, the longest words.
for (const [name, size] of [
  ['an upright small phone', { width: 360, height: 740 }],
  ['a sideways small phone', { width: 740, height: 360 }],
  ['a tablet', { width: 820, height: 1180 }],
  ["the example's 212 px box", { width: 640, height: 212 }],
  ["the example's 212 px box, no touch controls", { width: 640, height: 212 }],
] as const)
  test(`on ${name}, the card covers no control, HUD chip or pause; Bigger text grows it where there is room`, async ({
    page,
    live,
  }) => {
    await page.setViewportSize(size)
    const heights: number[] = []
    for (const textSize of [0, 2]) {
      // oxlint-disable no-await-in-loop -- Normal text, then the biggest, on a fresh page each
      await page.addInitScript(
        (kept) => {
          localStorage.setItem('automata:test-game:settings', JSON.stringify(kept))
        },
        { textSize, language: 'es' },
      )
      await open(page, name.includes('no touch') ? live.url : `${live.url}?touch`)
      await page.evaluate(() => window['__automata'].send('skip'))
      await screenIs(page, 'menu')
      await page.evaluate(() => window['__automata'].send('new-game'))
      await screenIs(page, 'play')
      const good = readFileSync(levelPath(live), 'utf8')
      saveLevel(live, good.replace('"kind": "level",', '"kind": "level"'))
      await expect(page.getByRole('alert')).toBeVisible({ timeout: 2000 })
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
      const shown = await page.getByRole('alert').boundingBox()
      const box = await page.locator('[data-automata="box"]').boundingBox()
      if (!shown || !box) throw new Error('The card or the game box has no place on the page.')
      expect(shown.y).toBeGreaterThanOrEqual(box.y)
      expect(shown.y + shown.height).toBeLessThanOrEqual(box.y + box.height)
      const others = [
        ...(await page.locator('.automata-shell .touch .pad').all()),
        ...(await page.locator('.hud .chip').all()),
        page.getByRole('button', { name: 'Pausa', exact: true }),
      ]
      expect(others.length).toBeGreaterThan(name.includes('no touch') ? 1 : 2)
      for (const other of others) {
        const place = await other.boundingBox()
        if (place) expect(apart(shown, place)).toBe(true)
      }
      heights.push(
        await page
          .getByRole('alert')
          .locator('h3')
          .evaluate((heading) => Number.parseFloat(getComputedStyle(heading).fontSize)),
      )
      saveLevel(live, good)
      await expect(page.getByRole('alert')).toBeHidden({ timeout: 2000 })
      // oxlint-enable no-await-in-loop
    }
    // A short box keeps the card's size, so it stays below the HUD row.
    if (size.height > 300) expect(heights[1]).toBeGreaterThan(heights[0] ?? 0)
    else expect(heights[1]).toBe(heights[0])
  })

// Design round I2: on an upright small phone the pads fill the bottom, so a lifted card would land on the picture.
// Board 2 keeps the game in view: for each sentence, in English and in Spanish (the longer words), the card covers
// under a third of the picture.
const mistakes: [string, (good: string) => string][] = [
  ['a word for a number', (good) => good.replace(/"seconds": \d+/, '"seconds": "sixty"')],
  ['no comma', (good) => good.replace('"kind": "level",', '"kind": "level"')],
  ['an id that does not match', (good) => good.replace('"id": "level"', '"id": "other"')],
]
for (const language of ['en', 'es'])
  test(`on an upright small phone in ${language}, the card hides under a third of the picture`, async ({
    page,
    live,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.addInitScript((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), {
      language,
      languagePicked: true,
    })
    await open(page, `${live.url}?touch`)
    await page.evaluate(() => window['__automata'].send('skip'))
    await screenIs(page, 'menu')
    await page.evaluate(() => window['__automata'].send('new-game'))
    await screenIs(page, 'play')
    const good = readFileSync(levelPath(live), 'utf8')
    const picture = await page.locator('[data-automata="box"] > canvas').boundingBox()
    if (!picture) throw new Error('The picture has no place on the page.')
    for (const [name, broken] of mistakes) {
      // oxlint-disable no-await-in-loop -- one mistake at a time, fixed before the next
      saveLevel(live, broken(good))
      await expect(page.getByRole('alert'), name).toBeVisible({ timeout: 2000 })
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
      const shown = await page.getByRole('alert').boundingBox()
      if (!shown) throw new Error('The card has no place on the page.')
      const covered = Math.max(
        0,
        Math.min(shown.y + shown.height, picture.y + picture.height) - Math.max(shown.y, picture.y),
      )
      expect(covered / picture.height, name).toBeLessThan(1 / 3)
      for (const other of [
        ...(await page.locator('.automata-shell .touch .pad').all()),
        ...(await page.locator('.hud .chip').all()),
      ]) {
        const place = await other.boundingBox()
        if (place) expect(apart(shown, place), name).toBe(true)
      }
      saveLevel(live, good)
      await expect(page.getByRole('alert'), name).toBeHidden({ timeout: 2000 })
      // oxlint-enable no-await-in-loop
    }
  })

// Critic A, R2: with no touch controls there is no gap between pads, so the card keeps board 2's size, centred.
test('on a computer with no touch controls, the card is at most 31em wide and centred in the game', async ({
  page,
  live,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await open(page, live.url)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  saveLevel(live, readFileSync(levelPath(live), 'utf8').replace('"kind": "level",', '"kind": "level"'))
  await expect(page.getByRole('alert')).toBeVisible({ timeout: 2000 })
  const shown = await page.getByRole('alert').boundingBox()
  const box = await page.locator('[data-automata="box"]').boundingBox()
  const em = await page.getByRole('alert').evaluate((alert) => Number.parseFloat(getComputedStyle(alert).fontSize))
  if (!shown || !box) throw new Error('The card or the game box has no place on the page.')
  expect(shown.width).toBeLessThanOrEqual(31 * em + 1)
  expect(Math.abs(shown.x + shown.width / 2 - (box.x + box.width / 2))).toBeLessThanOrEqual(2)
})

test('the tag debug holds on the development server', async ({ page, live }) => {
  const file = join(live.dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  writeFileSync(file, pretty({ ...manifest, overrides: { debug: { start: 'play' } } }))
  await open(page, live.url)
  await screenIs(page, 'play')
})

test('G60 · development skips required full screen with one note', async ({ page, live }) => {
  const notes: string[] = []
  page.on('console', (message) => {
    if (message.text().includes('requires full screen')) notes.push(message.text())
  })
  await page.route('**/automata.json', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...(await response.json()), fullscreen: 'required' } })
  })
  await open(page, live.url)
  expect(notes).toHaveLength(1)
})

test('a development renderer rewinds the running game and downloads the previous branch', async ({ page }) => {
  const dev = await devGame((dir) => {
    const entry = join(dir, 'src/main.ts')
    const setup = `
      import { developModule, timeTravel } from '@automataframework/core'
      window.__automataModules = () => [developModule(), {
        name: 'timeline-probe',
        build() {},
        async openRenderer(renderer) {
          window.travel = renderer.shared(timeTravel)
        },
      }]
    `
    writeFileSync(entry, setup + readFileSync(entry, 'utf8'))
  })
  try {
    await openMarked(page, dev)
    await page.evaluate(() => window['__automata'].send('new-game'))
    await screenIs(page, 'play')
    await page.waitForFunction(() => {
      const { travel } = window as Window & { travel?: import('@automataframework/core').TimeTravel }
      return travel && travel.tick > 10 && travel.last > 10 && window['__automata'].state().tick > 10
    })
    const download = page.waitForEvent('download')
    const before = await page.evaluate(() => {
      const { travel } = window as Window & typeof globalThis & { travel: import('@automataframework/core').TimeTravel }
      travel.pause()
      const end = travel.snapshot()
      travel.seek(3)
      const at = window['__automata'].state().tick
      travel.resume()
      return { at, end: { tick: end.tick, hash: end.hash } }
    })
    expect(before.at).toBe(3)
    const branch = await download
    expect(branch.suggestedFilename()).toBe('branch.json')
    expect(JSON.parse(readFileSync(await branch.path(), 'utf8')).end).toEqual(before.end)
  } finally {
    await dev.close()
  }
})
