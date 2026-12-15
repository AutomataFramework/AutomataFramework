// Step 6 Sound through the shell: the test game's music by name, faded between its two episodes; menus that keep the
// track; a save that brings its episode's track back, after a reload too; at most 16 effects; the Background sound
// slider by touch, keys and a pad, measured at every size; sound before the first press; and the edge cases (a hidden
// page mid-fade, a sound file that comes late or never, no network after loading). Each wait is on the audio clock or
// on what plays, never a sleep.
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import {
  type Way,
  backBy,
  choose,
  continueNewest,
  expect,
  focusBy,
  keptSettings,
  open,
  padPress,
  padStandIn,
  pause,
  pressBy,
  reopened,
  screenIs,
  test,
  walkTo,
} from '../lib/fixture.ts'

type Track = { id: string; level: number }
type SoundNow = { time: number; tracks: { music: Track[]; background: Track[] }; effects: number }
type Tests = { sound(): SoundNow; soundBurst?: number; asksEachStep?: number }

const sound = (page: Page): Promise<SoundNow> => page.evaluate(() => (window['__automata'] as unknown as Tests).sound())
const played = (page: Page): Promise<number> => page.evaluate(() => window['__automata'].played())
const gain = (page: Page, bus: string): Promise<number> => page.evaluate((b) => window['__automata'].gain(b), bus)
const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const episode = (page: Page): Promise<string> =>
  page.evaluate(() => (window['__automata'].state().game as unknown as { episode: string }).episode)

/** Waits until the audio clock has reached `time` seconds. */
const clockAt = (page: Page, time: number): Promise<unknown> =>
  page.waitForFunction((t) => (window['__automata'] as unknown as Tests).sound().time >= t, time)

/** Waits until `bus` plays the one track `id`, at its full level: its fade in is over and nothing else fades out. */
async function onlyTrack(page: Page, bus: 'music' | 'background', id: string): Promise<void> {
  try {
    await page.waitForFunction(
      ([b, wanted]) => {
        const tracks = (window['__automata'] as unknown as Tests).sound().tracks[b as 'music' | 'background']
        return tracks.length === 1 && tracks[0]?.id === wanted && (tracks[0]?.level ?? 0) >= 0.999
      },
      [bus, id] as const,
      { timeout: 15_000 },
    )
  } catch {
    throw new Error(
      `The ${bus} bus never played "${id}" alone; it played ${JSON.stringify((await sound(page)).tracks)}`,
    )
  }
}

/** Waits until the music bus fades between two tracks, and gives back both as they are part way. */
async function partWay(page: Page): Promise<SoundNow> {
  await page.waitForFunction(() => {
    const music = (window['__automata'] as unknown as Tests).sound().tracks.music
    return music.length === 2 && music.every((track) => track.level > 0 && track.level < 1)
  })
  return sound(page)
}

/** Catches every star at these points, one after another, until the game is won. */
async function catchAll(page: Page, stars: [number, number][]): Promise<void> {
  // oxlint-disable no-await-in-loop -- the stars are caught one after another
  for (const [index, [x, y]] of stars.entries()) {
    await walkTo(page, x, y)
    await page.waitForFunction(
      (n) => window['__automata'].state().game.score >= n || window['__automata'].state().outcome !== null,
      index + 1,
    )
  }
  // oxlint-enable no-await-in-loop
  await page.evaluate(() => window['__automata'].feed(null))
  await screenIs(page, 'win')
}
const episodeOne: [number, number][] = [
  [300, 160],
  [420, 250],
  [520, 90],
]

/** Opens the game, past the splash, and starts a new game with a real press, which also wakes the sound. */
async function newGame(page: Page, url: string): Promise<void> {
  await open(page, url)
  await send(page, 'skip')
  await screenIs(page, 'menu')
  await choose(page, 'New game')
  await screenIs(page, 'play')
}

/** Hides the page, or shows it again, as a browser does when its tab is left. */
const hide = (page: Page, hidden: boolean): Promise<void> =>
  page.evaluate((on) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => on })
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (on ? 'hidden' : 'visible') })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)

test('8, 1, 2: episode two fades to its own track, menus keep it, a save from episode one brings its track back, also after a reload', async ({
  page,
  game,
}) => {
  test.setTimeout(120_000)
  await newGame(page, `${game}?edition=ultimate`)
  await onlyTrack(page, 'music', 'music')
  await onlyTrack(page, 'background', 'wind')
  expect(await played(page)).toBe(2)

  // A save made in episode one.
  await send(page, 'pause')
  await send(page, 'save')
  await send(page, 'save-slot-1')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('automata:test-game:save:1'))).toContain('"tick"')
  await send(page, 'back')
  await send(page, 'resume')
  await screenIs(page, 'play')

  // Episode two: its music fades in while episode one's fades out, both heard part way, then only the new one.
  await catchAll(page, episodeOne)
  await choose(page, 'Next episode')
  await screenIs(page, 'next')
  await choose(page, 'Play next episode')
  await screenIs(page, 'play')
  const between = await partWay(page)
  expect(between.tracks.music.map((track) => track.id).toSorted()).toEqual(['music', 'music-two'])
  // The wind is on its own bus: the music's change never touched it.
  expect(between.tracks.background).toEqual([{ id: 'wind', level: 1 }])
  await onlyTrack(page, 'music', 'music-two')
  const copies = await played(page)

  // Pause, Settings and Sound keep the track: the same one, no new copy, its bus at 30% of the slider.
  await pause(page)
  await screenIs(page, 'pause')
  for (const screen of ['pause', 'settings', 'sound']) {
    // oxlint-disable no-await-in-loop -- one screen after another
    if (screen !== 'pause') await send(page, screen)
    await screenIs(page, screen)
    expect((await sound(page)).tracks.music.map((track) => track.id)).toEqual(['music-two'])
    expect(await played(page)).toBe(copies)
    // The sliders are loudnesses (60 is 16 dB down, 70 is 12 dB down), and off play 30% of that gain.
    expect(await gain(page, 'music')).toBeCloseTo(10 ** -0.8 * 0.3, 4)
    expect(await gain(page, 'background')).toBeCloseTo(10 ** -0.6 * 0.3, 4)
    // oxlint-enable no-await-in-loop
  }
  await send(page, 'back')
  await send(page, 'back')
  await screenIs(page, 'pause')

  // Loaded from episode two, the save of episode one brings its track back. The page is hidden half a second into
  // that fade and shown 3 s later: the fade has ended, the track plays alone at its full level, and no second copy
  // of it was made.
  await send(page, 'load')
  await send(page, 'slot-1')
  await send(page, 'ask-yes')
  await screenIs(page, 'play')
  expect(await episode(page)).toBe('one')
  const fading = await partWay(page)
  await clockAt(page, fading.time + 0.5)
  await hide(page, true)
  expect(await gain(page, 'master')).toBe(0)
  await clockAt(page, fading.time + 3.5)
  await hide(page, false)
  await onlyTrack(page, 'music', 'music')
  expect(await played(page)).toBe(copies + 1)

  // After a reload, Continue plays the track of the episode its save is in.
  await page.reload()
  await reopened(page)
  await send(page, 'skip')
  await screenIs(page, 'menu')
  await continueNewest(page)
  await screenIs(page, 'play')
  await onlyTrack(page, 'music', (await episode(page)) === 'two' ? 'music-two' : 'music')
  await onlyTrack(page, 'background', 'wind')
})

test('5: a burst of 40 effects never has more than 16 playing at once', async ({ page, game }) => {
  await newGame(page, game)
  // The page keeps the most effects it saw playing, frame by frame, while the game asks for 40 long ones.
  await page.evaluate(() => {
    const tests = window['__automata'] as unknown as Tests
    const seen = { most: 0 }
    Object.assign(window, { seen })
    const look = (): void => {
      seen.most = Math.max(seen.most, tests.sound().effects)
      requestAnimationFrame(look)
    }
    look()
    Object.assign(globalThis, { soundBurst: 40 })
  })
  await page.waitForFunction(() => (window['__automata'] as unknown as Tests).sound().effects === 16, undefined, {
    timeout: 20_000,
  })
  await page.waitForFunction(() => (globalThis as { soundBurst?: number }).soundBurst === 0, undefined, {
    timeout: 20_000,
  })
  expect(await page.evaluate(() => (window as unknown as { seen: { most: number } }).seen.most)).toBe(16)
  expect((await sound(page)).effects).toBeLessThanOrEqual(16)
  // The music and the wind were never stopped to make room.
  await onlyTrack(page, 'music', 'music')
  await onlyTrack(page, 'background', 'wind')
})

test('12: the test game sound files together stay under 400,000 bytes', () => {
  const folder = join(import.meta.dirname, '..', 'fixtures', 'test-game', 'public', 'sounds')
  const bytes = readdirSync(folder).reduce((sum, file) => sum + statSync(join(folder, file)).size, 0)
  test.info().annotations.push({ type: 'sound files', description: `${bytes} bytes` })
  expect(bytes).toBeLessThan(400_000)
})

test("12: playing a frame's list of 64 asks takes under 1 ms at the median of 100 frames", async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name !== 'computer', 'measured on the computer profile, as the spec names it')
  await newGame(page, game)
  await onlyTrack(page, 'music', 'music')
  const times = await page.evaluate(
    () =>
      new Promise<number[]>((done) => {
        const kept: number[] = []
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntriesByName('automata sound')) kept.push(entry.duration)
          if (kept.length >= 100) {
            observer.disconnect()
            Object.assign(globalThis, { asksEachStep: 0 })
            done(kept.slice(0, 100))
          }
        })
        observer.observe({ type: 'measure' })
        Object.assign(globalThis, { asksEachStep: 64 })
      }),
  )
  const median = times.toSorted((a, b) => a - b)[50] ?? Infinity
  info.annotations.push({ type: 'median', description: `${median.toFixed(3)} ms` })
  expect(median).toBeLessThan(1)
})

const ways: Way[] = ['touch', 'keys', 'pad']
for (const way of ways) {
  test(`9: the Background sound slider by ${way} alone sets its own bus, and Mute silences it with the rest`, async ({
    page,
    game,
  }) => {
    await padStandIn(page)
    await open(page, game)
    test.skip(way === 'touch' && !(await page.evaluate(() => 'ontouchstart' in window)), 'no touch screen here')
    await send(page, 'skip')
    await screenIs(page, 'menu')
    await pressBy(page, way, 'Settings')
    await screenIs(page, 'settings')
    await pressBy(page, way, 'Sound')
    await screenIs(page, 'sound')
    const names = await page.locator('.automata-shell .view .items .lbl').allTextContents()
    expect(names.map((name) => name.trim())).toEqual([
      'Everything',
      'Music',
      'Effects',
      'Background sound',
      'Mute all sound',
    ])
    const effects = await gain(page, 'effects')
    const slider = page.getByRole('slider', { name: 'Background sound' })
    if (way === 'touch') {
      const box = await slider.boundingBox()
      await slider.tap({ position: { x: 14 + ((box?.width ?? 0) - 28) * 0.2, y: (box?.height ?? 0) / 2 } })
    } else {
      await focusBy(page, way, 'Background sound')
      for (let n = 0; n < 2; n += 1)
        // oxlint-disable-next-line no-await-in-loop -- one step at a time, each let go before the next
        await (way === 'pad' ? padPress(page, 15) : page.keyboard.press('ArrowRight'))
    }
    const wanted = way === 'touch' ? 20 : 80
    await expect.poll(async () => (await keptSettings(page)).background).toBe(wanted)
    // The slider is a loudness, 2 dB a step of 5 (20 is 32 dB down, 80 is 8 dB down), and off play (a menu) the
    // background bus gets 30% of that gain, as music does; the other buses do not move.
    await expect.poll(() => gain(page, 'background')).toBeCloseTo(10 ** (2 * (wanted / 100 - 1)) * 0.3, 4)
    expect(await gain(page, 'effects')).toBe(effects)
    await pressBy(page, way, 'Mute all sound')
    await expect.poll(() => gain(page, 'master')).toBe(0)
    await backBy(page, way)
    await screenIs(page, 'settings')
  })
}

/** What is wrong with the Sound screen's layout now: cut words, words broken over lines, overlaps, short rows. */
const layoutProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const problems: string[] = []
    // oxlint-disable-next-line consistent-function-scoping -- it runs in the page, so it must be written inside it
    const named = (part: Element): string => (part.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)
    const rows = [...document.querySelectorAll('.automata-shell .view .items > .item')]
    for (const row of rows) {
      const box = row.getBoundingClientRect()
      if (box.height < 44) problems.push(`under 44 px tall: "${named(row)}"`)
      for (const part of row.querySelectorAll('.lbl, .out')) {
        const inner = part.getBoundingClientRect()
        if (
          part.scrollWidth > part.clientWidth + 1 ||
          inner.left < box.left - 1 ||
          inner.right > box.right + 1 ||
          inner.top < box.top - 1 ||
          inner.bottom > box.bottom + 1
        )
          problems.push(`cut off: "${named(part)}"`)
        const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT)
        for (let text = walker.nextNode(); text; text = walker.nextNode())
          for (const word of (text.textContent ?? '').matchAll(/\S+/g)) {
            const range = document.createRange()
            range.setStart(text, word.index)
            range.setEnd(text, word.index + word[0].length)
            const tops = new Set(
              [...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top / 4)),
            )
            if (tops.size > 1) problems.push(`a word broken over lines: "${word[0]}" in "${named(row)}"`)
          }
      }
    }
    const list = document.querySelector('.automata-shell .view .items')?.getBoundingClientRect()
    const parts = [...document.querySelectorAll('.automata-shell .view header, .automata-shell .view .back'), ...rows]
      .map((part) => {
        const own = part.getBoundingClientRect()
        if (!list || !part.classList.contains('item')) return { name: named(part), box: own }
        const top = Math.max(own.top, list.top)
        const bottom = Math.min(own.bottom, list.bottom)
        return { name: named(part), box: { left: own.left, right: own.right, top, bottom } }
      })
      .filter((part) => part.box.bottom - part.box.top > 0)
    for (const [index, a] of parts.entries())
      for (const b of parts.slice(index + 1))
        if (
          a.box.left < b.box.right - 1 &&
          b.box.left < a.box.right - 1 &&
          a.box.top < b.box.bottom - 1 &&
          b.box.top < a.box.bottom - 1
        )
          problems.push(`overlap: "${a.name}" and "${b.name}"`)
    const root = document.scrollingElement
    if (root && root.scrollWidth > root.clientWidth + 1) problems.push('the page scrolls sideways')
    return problems
  })

/** Keeps these settings, reloads, and opens the Sound screen as it then looks. */
async function soundScreenWith(page: Page, kept: Record<string, unknown>): Promise<void> {
  await page.evaluate((settings) => {
    const key = 'automata:test-game:settings'
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key) ?? '{}'), ...settings }))
  }, kept)
  await page.reload()
  await reopened(page)
  for (const [event, screen] of [
    ['skip', 'menu'],
    ['settings', 'settings'],
    ['sound', 'sound'],
  ] as const) {
    // oxlint-disable-next-line no-await-in-loop -- one screen after another
    await send(page, event)
    // oxlint-disable-next-line no-await-in-loop
    await screenIs(page, screen)
  }
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
}

test('9: at each size, text size and language, with the letters on and off, no row is cut, short or overlapping, and Back is reached', async ({
  page,
  game,
}, info) => {
  test.setTimeout(300_000)
  await open(page, game)
  const sizes = [page.viewportSize()]
  // The small phone is measured sideways too (the spec's smallest-phone edge case).
  if (info.project.name === 'small-phone') sizes.push({ width: 640, height: 360 })
  const found: string[] = []
  // oxlint-disable no-await-in-loop -- one size and setting at a time, each measured after a reload
  for (const size of sizes) {
    if (size) await page.setViewportSize(size)
    for (const language of ['en', 'es'])
      for (const textSize of [0, 1, 2])
        for (const readableFont of [false, true]) {
          await soundScreenWith(page, { language, textSize, readableFont })
          const at = `${size?.width}x${size?.height} ${language} text ${textSize}${readableFont ? ' letters' : ''}`
          for (const problem of await layoutProblems(page)) found.push(`${at}: ${problem}`)
          const back = page.locator('.automata-shell .view .back')
          await back.scrollIntoViewIfNeeded()
          if (!(await back.isVisible())) found.push(`${at}: Back is not reached`)
          if (textSize === 2 && readableFont)
            await info.attach(at, { body: await page.screenshot(), contentType: 'image/png' })
        }
  }
  // oxlint-enable no-await-in-loop
  expect(found).toEqual([])
})

test("9: in the example's short box (640 by 360, the game's box 212 px tall), a whole row shows and Back is in view", async ({
  page,
  game,
}, info) => {
  await page.setViewportSize({ width: 640, height: 212 })
  await open(page, game)
  const found: string[] = []
  // oxlint-disable no-await-in-loop -- one language after the other
  for (const language of ['en', 'es']) {
    await soundScreenWith(page, { language, textSize: 0, readableFont: false })
    for (const problem of await layoutProblems(page)) found.push(`${language}: ${problem}`)
    const view = await page.evaluate(() => {
      const items = document.querySelector('.automata-shell .view .items')?.getBoundingClientRect()
      const back = document.querySelector('.automata-shell .view .back')?.getBoundingClientRect()
      const whole = [...document.querySelectorAll('.automata-shell .view .items > .item')].filter((row) => {
        const box = row.getBoundingClientRect()
        return items !== undefined && box.top >= items.top - 1 && box.bottom <= items.bottom + 1
      }).length
      return { whole, backSeen: back !== undefined && back.top >= 0 && back.bottom <= innerHeight + 1 }
    })
    if (view.whole < 1) found.push(`${language}: no whole row between the title and Back`)
    if (!view.backSeen) found.push(`${language}: Back is not in view`)
    await info.attach(`640x212 ${language}`, { body: await page.screenshot(), contentType: 'image/png' })
  }
  // oxlint-enable no-await-in-loop
  expect(found).toEqual([])
})

test('9: on a computer screen (1280 by 720) all five rows and Back show whole at once, as board 1 draws them', async ({
  page,
  game,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await open(page, game)
  const found: string[] = []
  // oxlint-disable no-await-in-loop -- one language after the other
  for (const language of ['en', 'es']) {
    await soundScreenWith(page, { language, textSize: 0, readableFont: false })
    const view = await page.evaluate(() => {
      const items = document.querySelector('.automata-shell .view .items')?.getBoundingClientRect()
      const back = document.querySelector('.automata-shell .view .back')?.getBoundingClientRect()
      const rows = [...document.querySelectorAll('.automata-shell .view .items > .item')]
      const cut = rows
        .filter((row) => {
          const box = row.getBoundingClientRect()
          return items === undefined || box.top < items.top - 1 || box.bottom > items.bottom + 1
        })
        .map((row) => (row.textContent ?? '').trim().slice(0, 30))
      return { rows: rows.length, cut, backSeen: back !== undefined && back.top >= 0 && back.bottom <= innerHeight + 1 }
    })
    if (view.rows !== 5) found.push(`${language}: ${view.rows} rows, not 5`)
    for (const row of view.cut) found.push(`${language}: "${row}" is not whole`)
    if (!view.backSeen) found.push(`${language}: Back is not in view`)
  }
  // oxlint-enable no-await-in-loop
  expect(found).toEqual([])
})

test('11: before the first press music and wind wait and effects are dropped; at the press they start from the beginning', async ({
  page,
  game,
}) => {
  // Headless browsers let sound play before a press, so each new AudioContext is held as a browser that waits for a
  // press holds it; only the shell's own wake on the press below can start it.
  await page.addInitScript(() => {
    const Made = globalThis.AudioContext
    globalThis.AudioContext = class extends Made {
      constructor(...options: ConstructorParameters<typeof AudioContext>) {
        super(...options)
        void this.suspend()
      }
    }
  })
  await open(page, game)
  // No press yet: the menu and the new game are reached by events alone.
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  const held = (await sound(page)).time
  await page.evaluate(() => Object.assign(globalThis, { asksEachStep: 1 }))
  await walkTo(page, 300, 160)
  await page.waitForFunction(() => window['__automata'].state().game.score >= 1)
  await page.evaluate(() => Object.assign(globalThis, { asksEachStep: 0 }))
  // Sound's clock stood still the whole time: nothing was let through before the press.
  expect((await sound(page)).time).toBe(held)
  // The music and the wind were asked for; no effect was made while sound was off.
  expect(await played(page)).toBe(2)
  expect((await sound(page)).effects).toBe(0)
  await page.keyboard.press('Shift')
  await clockAt(page, 0.1)
  await onlyTrack(page, 'music', 'music')
  await onlyTrack(page, 'background', 'wind')
  expect(await played(page)).toBe(2)
})

test('edge case: a sound file that never answers does not hold the game up, and plays from when it arrives', async ({
  page,
  game,
}) => {
  const { promise: held, resolve: letGo } = Promise.withResolvers<void>()
  await page.route('**/sounds/wind.wav', async (route) => {
    await held
    await route.continue()
  })
  await newGame(page, game)
  await onlyTrack(page, 'music', 'music')
  expect((await sound(page)).tracks.background).toEqual([])
  letGo()
  await onlyTrack(page, 'background', 'wind')
})

test('edge case: a second track that fails keeps the first playing, says so once by name, and nothing is fetched offline', async ({
  page,
  context,
  game,
}) => {
  test.setTimeout(90_000)
  await page.route('**/sounds/music-two.wav', (route) => route.abort())
  const warnings: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'warning') warnings.push(message.text())
  })
  await newGame(page, `${game}?edition=ultimate`)
  await onlyTrack(page, 'music', 'music')
  await catchAll(page, episodeOne)
  await choose(page, 'Next episode')
  await screenIs(page, 'next')
  // Step 9: episode two's level is read as it starts, so the page goes offline once it has started, not before.
  await choose(page, 'Play next episode')
  await screenIs(page, 'play')
  expect(await episode(page)).toBe('two')
  const asked: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  await context.setOffline(true)
  await clockAt(page, (await sound(page)).time + 2)
  expect((await sound(page)).tracks.music).toEqual([{ id: 'music', level: 1 }])
  expect(warnings.filter((line) => line.includes('"music-two"'))).toHaveLength(1)
  expect(asked).toEqual([])
  await context.setOffline(false)
})
