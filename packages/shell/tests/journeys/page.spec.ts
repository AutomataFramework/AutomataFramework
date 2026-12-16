// The page around the game: loading, the start-up questions, Spanish, a new version, the browser's own habits,
// errors from anywhere, the sound mixer, the graphics levels, the page parts that are on by default, and `?debug`.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import {
  answerStartup,
  changeFile,
  choose,
  expect,
  focusBy,
  frames,
  open,
  ownCopy,
  padStandIn,
  pause,
  screenIs,
  test,
  walkTo,
} from '../lib/fixture.ts'

const shellDir = fileURLToPath(new URL('../../', import.meta.url))
const wordsOf = (file: string): Record<string, string> => {
  const { $schema: _, ...words } = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>
  return words
}
const shellEn = wordsOf(join(shellDir, 'messages/en.json'))
const shellEs = wordsOf(join(shellDir, 'messages/es.json'))
const gameEn = wordsOf(join(shellDir, 'tests/fixtures/test-game/messages/en.json'))
const gameEs = wordsOf(join(shellDir, 'tests/fixtures/test-game/messages/es.json'))
/** A shell word as a player reads it, in English or in Spanish. */
const said = (words: Record<string, string>, name: string): string => {
  const word = words[name]
  if (word === undefined) throw new Error(`The shell has no word "${name}".`)
  return word
}
const en = (name: string): string => said(shellEn, name)
const es = (name: string): string => said(shellEs, name)

/** A word on its own, not inside a longer one ("Most" is not in "Mostrar"). */
const wholeWord = (word: string): RegExp =>
  new RegExp(`(?<!\\p{L})${word.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)}(?!\\p{L})`, 'u')

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const shellText = (page: Page): Promise<string> =>
  page.evaluate(() => (document.querySelector('.automata-shell') as HTMLElement | null)?.innerText ?? '')

/** On a phone held upright the turn-sideways prompt comes first: "Play upright anyway". */
async function upright(page: Page): Promise<void> {
  const prompt = page.getByRole('dialog', { name: en('turnSideways') })
  if (await prompt.isVisible()) await prompt.getByRole('button').click()
}

/** Catches the three stars, one after another: a win. */
async function catchAll(page: Page): Promise<void> {
  for (const [score, [x, y]] of [
    [1, [300, 160]],
    [2, [420, 250]],
    [3, [520, 90]],
  ] as const) {
    // oxlint-disable-next-line no-await-in-loop -- the stars are caught one after another
    await walkTo(page, x, y)
    // oxlint-disable-next-line no-await-in-loop
    await page.waitForFunction((n) => window['__automata'].state().game.score >= n, score)
  }
  await screenIs(page, 'win')
}

/** A copy of the game with a `page` file that turns these parts off. */
async function withPageFile(built: string, page: Record<string, boolean>) {
  const copy = await ownCopy(built)
  writeFileSync(join(copy.dir, 'config/page.json'), JSON.stringify({ format: 1, id: 'page', kind: 'page', ...page }))
  const listPath = join(copy.dir, 'automata.json')
  const list = JSON.parse(readFileSync(listPath, 'utf8')) as { content: unknown[] }
  list.content.push({ id: 'page', kind: 'page', path: 'config/page.json' })
  writeFileSync(listPath, JSON.stringify(list))
  return copy
}

test('criterion 1: slow files show a loading bar that only rises, then the menu', async ({ page, game }) => {
  // The sounds wait until the test has looked at the bar three times, so a slow machine that took long to show the
  // bar still sees it part way, not only at the end. However the looks end, the sounds are let go after them.
  const { promise: held, resolve: letGo } = Promise.withResolvers<void>()
  await page.route('**/sounds/*', async (route) => {
    await held
    await route.continue()
  })
  const seen: number[] = []
  await page.goto(game)
  const bar = page.getByRole('progressbar')
  await expect(bar).toBeVisible()
  for (let n = 0; n < 60 && seen.at(-1) !== 100; n += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one look at the bar each time
    const value = await page.evaluate(() => document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow'))
    if (value === undefined || value === null) break
    seen.push(Number(value))
    if (seen.length === 3) letGo()
    // oxlint-disable-next-line no-await-in-loop
    await page.waitForTimeout(100)
  }
  letGo()
  expect(seen.length).toBeGreaterThan(1)
  expect(seen.toSorted((a, b) => a - b)).toEqual(seen)
  expect(seen[0]).toBeLessThan(100)
  await page.waitForFunction(() => window['__automata']?.ready === true)
  await answerStartup(page)
  await expect(bar).toBeHidden()
})

test('criterion 1: a file that cannot be read ends on the plain problem page, not a stuck bar', async ({
  page,
  game,
}) => {
  await page.route('**/screens/menu.json', (route) => route.fulfill({ status: 404, body: '' }))
  await page.goto(game)
  await expect(page.locator('body')).toContainText('menu.json')
  await expect(page.getByRole('progressbar')).toBeHidden()
})

test('criterion 2 and 3: a first visit asks the language; Spanish then shows on every screen, and a reload never asks again', async ({
  page,
  game,
}) => {
  await open(page, game, '', 'left')
  await upright(page)
  await screenIs(page, 'pick-language')
  await expect(page.getByRole('heading', { name: en('pickLanguage') })).toBeVisible()
  await page.getByRole('radio', { name: 'Español' }).click()
  await page.getByRole('button', { name: es('goOn'), exact: true }).click()
  // The flashing-lights warning, in Spanish now.
  await expect(page.getByRole('dialog', { name: es('flashingTitle') })).toBeVisible()
  await answerStartup(page)
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('es')

  // Every word the English has and the Spanish says differently must be gone from each screen.
  const english = Object.entries({ ...shellEn, ...gameEn })
    .filter(([name, word]) => word.length > 3 && word !== ({ ...shellEs, ...gameEs } as Record<string, string>)[name])
    .map(([, word]) => word)
  const noEnglish = async (where: string): Promise<void> => {
    const text = await shellText(page)
    expect(
      english.filter((word) => wholeWord(word).test(text)),
      `English on ${where}: ${text}`,
    ).toEqual([])
  }
  for (const events of [[], ['skip'], ['settings'], ['sound'], ['back', 'controls']]) {
    // oxlint-disable-next-line no-await-in-loop -- one screen after another
    for (const e of events) await send(page, e)
    // oxlint-disable-next-line no-await-in-loop
    await frames(page)
    // oxlint-disable-next-line no-await-in-loop
    await noEnglish(await page.evaluate(() => window['__automata'].screen()))
  }
  // The fonts carry every letter Spanish needs.
  const covered = await page.evaluate(() => {
    const letters = [...'áéíóúñ¿¡ü'].map((c) => c.codePointAt(0) ?? 0)
    const ranges = [...document.fonts]
      .filter((face) => face.status === 'loaded')
      .flatMap((face) => face.unicodeRange.split(','))
      .map((range) => range.trim().replace('U+', '').split('-'))
      .map(([a = '0', b]) => [Number.parseInt(a, 16), Number.parseInt(b ?? a, 16)] as const)
    return letters.every((c) => ranges.some(([a, b]) => c >= a && c <= b))
  })
  expect(covered).toBe(true)

  await page.reload()
  await page.waitForFunction(() => window['__automata']?.ready === true)
  // The sideways prompt is asked once a visit, so a phone held upright meets it again first, in Spanish now.
  const turn = page.getByRole('dialog', { name: es('turnSideways') })
  if (await turn.isVisible()) await turn.getByRole('button').click()
  await page.waitForFunction(() => window['__automata'].started)
  expect(await page.evaluate(() => window['__automata'].screen())).not.toBe('pick-language')
  await expect(page.getByRole('dialog', { name: es('flashingTitle') })).toHaveCount(0)
})

test('criterion 4: a changed game on the server offers the new version when the page comes back, and Get it now reloads', async ({
  page,
  served,
}) => {
  const copy = await ownCopy(served.built)
  try {
    await open(page, copy.url)
    const listPath = join(copy.dir, 'automata.json')
    writeFileSync(listPath, readFileSync(listPath, 'utf8').replace('"Test Game"', '"Test Game 2"'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.locator('.automata-shell .popups')).toContainText(en('newVersion'))
    const reloaded = page.waitForEvent('load')
    await page.getByRole('button', { name: en('getNewVersion') }).click()
    await reloaded
  } finally {
    await copy.close()
  }
})

// Review finding 2 (#68): the d-pad only walked the screen's own parts, so a pop-up's button could not be reached.
test('criterion 12: a pad alone reaches a pop-up and presses Get it now', async ({ page, served }) => {
  await padStandIn(page)
  const copy = await ownCopy(served.built)
  try {
    await open(page, copy.url)
    await send(page, 'skip')
    await screenIs(page, 'menu')
    const listPath = join(copy.dir, 'automata.json')
    writeFileSync(listPath, readFileSync(listPath, 'utf8').replace('"Test Game"', '"Test Game 2"'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.locator('.automata-shell .popups')).toContainText(en('newVersion'))
    await focusBy(page, 'pad', en('close'))
    await focusBy(page, 'pad', en('getNewVersion'))
    // A down on the pad: the press reloads the page, so the let-go never comes in this page.
    const reloaded = page.waitForEvent('load')
    await page.evaluate(() => {
      const pad = (window as unknown as Record<string, { buttons: { pressed: boolean; value: number }[] }>)['__pad']
      Object.assign(pad?.buttons[0] ?? {}, { pressed: true, value: 1 })
    })
    await reloaded
  } finally {
    await copy.close()
  }
})

test('criterion 5: the page does not scroll, select, zoom or open menus over the game', async ({ page, game }) => {
  await open(page, game)
  const got = await page.evaluate(() => {
    const box = document.querySelector('canvas')?.parentElement as HTMLElement
    return {
      touch: getComputedStyle(box).touchAction,
      overscroll: getComputedStyle(document.documentElement).overscrollBehavior,
      select: getComputedStyle(box).userSelect,
      menus: ['contextmenu', 'selectstart', 'dblclick', 'gesturestart'].map((type) => {
        const event = new Event(type, { bubbles: true, cancelable: true })
        document.querySelector('canvas')?.dispatchEvent(event)
        return event.defaultPrevented
      }),
      scrolls: document.scrollingElement ? document.scrollingElement.scrollHeight > innerHeight : false,
    }
  })
  expect(got).toEqual({
    touch: 'none',
    overscroll: 'none',
    select: 'none',
    menus: [true, true, true, true],
    scrolls: false,
  })
})

test('criterion 5: Full screen on Settings goes fullscreen and back', async ({ page, game }, info) => {
  test.skip(info.project.name !== 'computer', 'a computer browser lets a page go fullscreen')
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'settings')
  await page.getByRole('button', { name: /Full screen/ }).click()
  await page.waitForFunction(() => document.fullscreenElement !== null)
  await expect(page.getByRole('button', { name: /Full screen/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: /Full screen/ }).click()
  await page.waitForFunction(() => document.fullscreenElement === null)
})

test('criterion 5: Full screen is not offered where the browser cannot do it', async ({ page, game }) => {
  await page.addInitScript(() => {
    for (const name of ['fullscreenEnabled', 'webkitFullscreenEnabled'])
      Object.defineProperty(Document.prototype, name, { get: () => false })
  })
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'settings')
  await expect(page.getByRole('button', { name: 'Back' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Full screen/ })).toHaveCount(0)
})

test('criterion 6: an error outside the game loop shows the error screen, and Try again plays', async ({
  page,
  game,
}) => {
  const logged: string[] = []
  page.on('console', (message) => logged.push(message.text()))
  await open(page, game)
  await send(page, 'skip')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  await page.evaluate(() => void setTimeout(() => void Promise.reject(new Error('broke away from the loop'))))
  await expect(page.getByRole('heading', { name: en('oops') })).toBeVisible()
  expect(logged.join(' ')).toContain('broke away from the loop')
  await choose(page, 'Try again')
  await screenIs(page, 'play')
})

test('criterion 8: music plays, quieter off play; a point plays an effect; Mute silences it all', async ({
  page,
  game,
}) => {
  await open(page, game)
  await send(page, 'skip')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  // The music and the wind under it (step 6: the test game has background sound), then the point's effect.
  await page.waitForFunction(() => window['__automata'].played() >= 2)
  // The music slider's 60 is a loudness 16 dB down (step 6, owner: sound is logarithmic), a gain of 0.158.
  expect(await page.evaluate(() => window['__automata'].gain('music'))).toBeCloseTo(10 ** -0.8, 4)
  await walkTo(page, 300, 160)
  await page.waitForFunction(() => window['__automata'].state().game.score >= 1)
  await page.waitForFunction(() => window['__automata'].played() >= 3)
  await page.evaluate(() => window['__automata'].feed(null))
  await pause(page)
  await screenIs(page, 'pause')
  expect(await page.evaluate(() => window['__automata'].gain('music'))).toBeCloseTo(10 ** -0.8 * 0.3, 4)
  await send(page, 'settings')
  await send(page, 'sound')
  await page.getByRole('switch', { name: /Mute all sound/ }).click()
  expect(await page.evaluate(() => window['__automata'].gain('master'))).toBe(0)
})

// Review finding 4 (#68): the test game asks for its looping music at the start of every game, and each new game
// started another copy on top. Nothing else plays here, so the count of sounds started is the count of copies of the
// music and of the wind under it (step 6), one each.
test('criterion 8: three new games in one visit play one copy of the looping music', async ({ page, game }) => {
  await open(page, game)
  await send(page, 'skip')
  for (let round = 1; round <= 3; round += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one game after another
    await send(page, 'new-game')
    // oxlint-disable-next-line no-await-in-loop
    await screenIs(page, 'play')
    // oxlint-disable-next-line no-await-in-loop
    await page.waitForFunction(() => window['__automata'].played() >= 2)
    // oxlint-disable-next-line no-await-in-loop
    await frames(page, 10)
    if (round === 3) break
    // oxlint-disable-next-line no-await-in-loop
    await send(page, 'pause')
    // oxlint-disable-next-line no-await-in-loop
    await send(page, 'main-menu')
    // oxlint-disable-next-line no-await-in-loop
    await send(page, 'ask-yes')
    // oxlint-disable-next-line no-await-in-loop
    await screenIs(page, 'menu')
  }
  expect(await page.evaluate(() => window['__automata'].played())).toBe(2)
})

// Review finding 3 (#68): where every level draws the same pixels (one device pixel per point), the row is not shown.
test('criterion 9: Graphics shows on Settings only where its levels draw differently', async ({
  page,
  game,
  served,
}) => {
  const row = page.locator('.automata-shell .view').getByText(en('graphics'), { exact: true })
  // The test game leaves the row off until its levels change something a player can see.
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'settings')
  await screenIs(page, 'settings')
  await expect(row).toHaveCount(0)

  const copy = await ownCopy(served.built)
  try {
    const path = join(copy.dir, 'screens/settings.json')
    const file = JSON.parse(readFileSync(path, 'utf8')) as { items: unknown[] }
    file.items.splice(3, 0, {
      type: 'steps',
      id: 'graphics',
      label: 'graphics',
      setting: 'graphics',
      levels: ['graphicsAuto', 'graphicsLow', 'graphicsMedium', 'graphicsHigh'],
      when: 'sharp-screen',
    })
    writeFileSync(path, JSON.stringify(file))
    await open(page, copy.url)
    await send(page, 'skip')
    await send(page, 'settings')
    await screenIs(page, 'settings')
    const ratio = await page.evaluate(() => devicePixelRatio)
    if (ratio > 1) await expect(row).toBeVisible()
    else await expect(row).toHaveCount(0)
  } finally {
    await copy.close()
  }
})

test('criterion 9: each graphics level draws the canvas at its pixel ratio', async ({ page, game }, info) => {
  test.skip(info.project.name !== 'small-phone', 'the small phone has a sharp screen (2.75) to cap')
  // Held sideways and a little bigger, so each level gives a different size: the renderer draws in quarter steps,
  // never under the game's own size and never over 3 times it.
  await page.setViewportSize({ width: 800, height: 450 })
  await open(page, game)
  expect(await page.evaluate(() => window['__automata'].graphics().level)).toBe(2)
  for (const [level, cap] of [
    [1, 1],
    [2, 1.5],
    [3, Infinity],
  ] as const) {
    // oxlint-disable-next-line no-await-in-loop -- one level after another, each kept and read back on a new visit
    await page.evaluate((l) => {
      const key = 'automata:test-game:settings'
      localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key) ?? '{}'), graphics: l }))
    }, level)
    // oxlint-disable-next-line no-await-in-loop
    await open(page, game)
    // oxlint-disable-next-line no-await-in-loop
    const m = await page.evaluate(() => ({
      backing: document.querySelector('canvas')?.width ?? 0,
      shown: document.querySelector('canvas')?.getBoundingClientRect().width ?? 0,
      ratio: devicePixelRatio,
      level: window['__automata'].graphics().level,
    }))
    expect(m.level).toBe(level)
    const steps = Math.min(3, Math.max(1, Math.round((m.shown / 640) * Math.min(cap, m.ratio) * 4) / 4))
    expect(m.backing, JSON.stringify(m)).toBe(640 * steps)
  }
})

test('criterion 9: Auto starts at Medium on a phone and steps down once when frames are slow', async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name !== 'small-phone', 'Auto starts at Medium where the pointer is coarse')
  await page.addInitScript(() => {
    const next = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (run) =>
      next((time) => {
        const until = performance.now() + 50
        while (performance.now() < until) {
          // A slow device: each frame takes 50 ms.
        }
        run(time)
      })
  })
  await open(page, game)
  // Auto starts at Medium on a phone (the test above); only seconds of play count, so the menu leaves it there.
  await page.waitForTimeout(4000)
  expect(await page.evaluate(() => window['__automata'].graphics().level)).toBe(2)
  // In play, slow frames step it down to Low, and it stays there.
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await page.waitForFunction(() => window['__automata'].graphics().level === 1, undefined, { timeout: 15_000 })
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('automata:test-game:settings') ?? '{}').graphics),
  ).toBe(0)
})

test('criterion 10: buzz, the no-graphics-card note, turn sideways and the flashing warning are on by default', async ({
  page,
  served,
}, info) => {
  await page.addInitScript(() => {
    const buzzed: number[] = []
    Object.assign(window, { buzzed })
    Object.defineProperty(navigator, 'vibrate', { value: (ms: number) => buzzed.push(ms) > 0 })
  })
  // Step 10c: only a game that does not grow taller asks to be turned, so the test game is served as one that grows
  // wider (the test game itself grows both ways).
  const wider = await ownCopy(served.built)
  changeFile(wider.dir, 'automata.json', (list) => ({ ...list, grows: 'wider' }))
  await open(page, wider.url, '', 'left')
  // Review finding 5 (#68): one question at a time, in order (sideways, language, flashing, then the note), and
  // nothing of the screen underneath shows around a dialog.
  const view = page.locator('.automata-shell .view')
  const note = page.locator('.automata-shell .popup')
  // The test game is wide; a phone or tablet held upright is asked to turn first, a computer never.
  const sideways = page.getByRole('dialog', { name: en('turnSideways') })
  if (info.project.name === 'computer') await expect(sideways).toHaveCount(0)
  else {
    await expect(sideways).toBeVisible()
    await expect(page.getByText(en('pickLanguage'))).toHaveCount(0)
    await expect(note).toHaveCount(0)
    await sideways.getByRole('button', { name: en('playUpright') }).click()
  }
  await screenIs(page, 'pick-language')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(note).toHaveCount(0)
  await page.getByRole('button', { name: 'Go on', exact: true }).click()
  const flashing = page.getByRole('dialog', { name: en('flashingTitle') })
  await expect(flashing).toBeVisible()
  await expect(view).toHaveCount(0)
  await expect(note).toHaveCount(0)
  await flashing.getByRole('button').click()
  // The note shows last, and only where this browser draws without a graphics card (Chromium headless does; the
  // tablet's WebKit names no software renderer).
  const software = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl')
    const debugInfo = gl?.getExtension('WEBGL_debug_renderer_info')
    const name: unknown = gl && debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : ''
    return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(name))
  })
  await page.waitForFunction(() => window['__automata'].started)
  if (software) await expect(page.locator('.automata-shell .popups')).toContainText(en('noGraphicsCard'))
  else {
    await frames(page, 10)
    await expect(note).toHaveCount(0)
  }
  await answerStartup(page)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await catchAll(page)
  expect(await page.evaluate(() => (window as unknown as { buzzed: number[] }).buzzed)).toEqual([80])
  await wider.close()
})

test('criterion 10: a page file turns each of them off', async ({ page, served }) => {
  const copy = await withPageFile(served.built, {
    buzz: false,
    gpuWarning: false,
    turnSideways: false,
    flashingWarning: false,
  })
  try {
    await page.addInitScript(() => {
      const buzzed: number[] = []
      Object.assign(window, { buzzed })
      Object.defineProperty(navigator, 'vibrate', { value: (ms: number) => buzzed.push(ms) > 0 })
    })
    await open(page, copy.url, '', 'left')
    await screenIs(page, 'pick-language')
    await page.getByRole('button', { name: 'Go on', exact: true }).click()
    await page.waitForFunction(() => window['__automata'].started)
    await frames(page, 10)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.automata-shell .popup')).toHaveCount(0)
    await send(page, 'skip')
    await send(page, 'new-game')
    await screenIs(page, 'play')
    await catchAll(page)
    expect(await page.evaluate(() => (window as unknown as { buzzed: number[] }).buzzed)).toEqual([])
  } finally {
    await copy.close()
  }
})

test('criterion 11: ?debug shows the debug window, its lines and buttons work; without it the library never loads', async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name !== 'computer', 'the debug window is for the person making the game, at a computer')
  const asked: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  await open(page, game)
  expect(asked.filter((url) => /imgui|loader/i.test(url))).toEqual([])
  expect(await page.evaluate(() => window['__automata'].debug)).toBeNull()

  asked.length = 0
  await open(page, game, '?debug')
  await page.waitForFunction(() => (window['__automata'].debug?.lines().length ?? 0) > 0)
  // With ?debug the library is asked for, so a renamed file cannot pass the check above by never matching.
  expect(asked.filter((url) => /imgui|loader/i.test(url)).length).toBeGreaterThan(0)
  const lines = await page.evaluate(() => window['__automata'].debug?.lines() ?? [])
  expect(lines.slice(0, 7).map((line) => line.split(' ')[0])).toEqual([
    'fps',
    'tick',
    'hash',
    'screen',
    'graphics',
    'sounds',
    'entities',
  ])
  // The test game has things and systems, so after them come its things per trait and its group and set times
  // (what each says is checked in things.spec.ts).
  expect(lines.slice(7).every((line) => /^(things |time |  )/.test(line))).toBe(true)
  // It starts folded as a bar; a click opens it.
  await expect(page.locator('.automata-debug canvas')).toBeHidden()
  await page.locator('.automata-debug > button').click()
  await expect(page.locator('.automata-debug canvas')).toBeVisible()
  // Its event button sends the flow's event: skip leaves the splash.
  await page.waitForFunction(() => window['__automata'].debug?.at('skip') !== undefined)
  const at = await page.evaluate(() => window['__automata'].debug?.at('skip'))
  expect(at).toBeTruthy()
  await page.mouse.click(at?.x ?? 0, at?.y ?? 0)
  await screenIs(page, 'menu')
  await page.waitForFunction(() => window['__automata'].debug?.lines().includes('screen menu'))
  // Hold still stops the ticks; Step one tick moves exactly one.
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await page.waitForFunction(() => window['__automata'].debug?.lines().includes('screen play'))
  const hold = await page.evaluate(() => window['__automata'].debug?.at('Hold still'))
  await page.mouse.click(hold?.x ?? 0, hold?.y ?? 0)
  // Once pressed, the button reads Go on.
  await page.waitForFunction(() => window['__automata'].debug?.at('Go on') !== undefined)
  const held = await page.evaluate(() => window['__automata'].state().tick)
  await frames(page, 10)
  expect(await page.evaluate(() => window['__automata'].state().tick)).toBe(held)
  const step = await page.evaluate(() => window['__automata'].debug?.at('Step one tick'))
  await page.mouse.click(step?.x ?? 0, step?.y ?? 0)
  // The step lands on the next frame the loop runs: wait for it, then see that no second one follows (DBG-n2).
  await page.waitForFunction((one) => window['__automata'].state().tick === one, held + 1)
  await frames(page, 5)
  expect(await page.evaluate(() => window['__automata'].state().tick)).toBe(held + 1)
})

test('?debug shows the worst frame, folds a key that changes every tick into one row, and a picked one before and after', async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name !== 'computer', 'the debug window is for the person making the game, at a computer')
  await open(page, game, '?debug')
  await page.waitForFunction(() => (window['__automata'].debug?.lines().length ?? 0) > 0)
  expect((await page.evaluate(() => window['__automata'].debug?.lines() ?? []))[0]).toMatch(
    /^fps \d+ \(lowest \d+, worst frame \d+ ms\)$/,
  )
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  // The time counts down each tick: more than the list's 20 rows, so without folding it would fill the list.
  await page.waitForFunction(() => window['__automata'].state().tick > 30)
  await page.locator('.automata-debug > button').click()
  await page.waitForFunction(() => window['__automata'].debug?.at('Changes') !== undefined)
  const tab = await page.evaluate(() => window['__automata'].debug?.at('Changes'))
  // A tab is picked as a person picks it: the pointer comes to rest on it, then clicks.
  await page.mouse.move(tab?.x ?? 0, tab?.y ?? 0)
  await frames(page, 2)
  await page.mouse.click(tab?.x ?? 0, tab?.y ?? 0)
  // The rows are built every frame, whichever tab is open; the first row has a place only once the tab draws it.
  await page.waitForFunction(() => window['__automata'].debug?.at('row 0') !== undefined)
  const rows = (await page.evaluate(() => window['__automata'].debug?.changes().rows)) ?? []
  const [newest = ''] = rows
  const [, times = '0'] = /^tick \d+ {2}ticksLeft {2}\((\d+) times\)###row 0$/.exec(newest) ?? []
  expect(Number(times)).toBeGreaterThan(20)
  expect(rows.filter((label) => label.includes('ticksLeft'))).toHaveLength(1)
  // Clicked while the game runs, as a person would: the row's count goes up under the pointer, and it is still picked.
  const row = await page.evaluate(() => window['__automata'].debug?.at('row 0'))
  await page.mouse.move(row?.x ?? 0, row?.y ?? 0)
  await frames(page, 2)
  await page.mouse.click(row?.x ?? 0, row?.y ?? 0)
  await page.waitForFunction(() => (window['__automata'].debug?.changes().picked.length ?? 0) === 2)
  // Paused, so the row's count and its after stay still while they are read.
  await send(page, 'pause')
  await screenIs(page, 'pause')
  const { rows: held = [], picked = [] } = (await page.evaluate(() => window['__automata'].debug?.changes())) ?? {}
  const [, heldTimes = '0'] = /\((\d+) times\)###row 0$/.exec(held[0] ?? '') ?? []
  const [before, after] = picked
  // The time left drops by one each tick: after is as many less than before as the times it changed.
  expect(Number(after?.replace('after ', ''))).toBe(Number(before?.replace('before ', '')) - Number(heldTimes))
})

test('?touch shows the touch controls on a computer in play, and a key press does not hide them', async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name !== 'computer', 'a phone or tablet shows them anyway')
  const controls = page.locator('.automata-shell .touch')
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await expect(controls).toHaveCount(0)
  await open(page, game, '?touch')
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await expect(controls).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await frames(page, 5)
  await expect(controls).toBeVisible()
})

test('N9: the no-graphics-card note shows on the first visit only, not again after a reload', async ({
  page,
  game,
}) => {
  const software = async (): Promise<boolean> =>
    page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl')
      const debugInfo = gl?.getExtension('WEBGL_debug_renderer_info')
      const name: unknown = gl && debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : ''
      return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(name))
    })
  const note = page.locator('.automata-shell .popups')
  await open(page, game, '', 'left')
  test.skip(!(await software()), 'this browser draws with a graphics card, so the note never shows')
  await upright(page)
  await screenIs(page, 'pick-language')
  await page.getByRole('button', { name: 'Go on', exact: true }).click()
  await page
    .getByRole('dialog', { name: en('flashingTitle') })
    .getByRole('button')
    .click()
  await page.waitForFunction(() => window['__automata'].started)
  await expect(note).toContainText(en('noGraphicsCard'))
  await page.reload()
  await page.waitForFunction(() => window['__automata']?.ready === true)
  await upright(page)
  await page.waitForFunction(() => window['__automata'].started)
  await frames(page, 10)
  expect(await shellText(page)).not.toContain(en('noGraphicsCard'))
})

test('N2: "Phone buzz" shows only where the device can buzz', async ({ page, game }) => {
  await open(page, game)
  const can = await page.evaluate(
    () => typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches,
  )
  await send(page, 'skip')
  await send(page, 'settings')
  await screenIs(page, 'settings')
  await expect(page.getByRole('switch', { name: new RegExp(en('buzz')) })).toHaveCount(can ? 1 : 0)
})
