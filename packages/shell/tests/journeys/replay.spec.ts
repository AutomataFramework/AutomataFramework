// Step 8, criteria 10 to 15: the last round, watched again. The test game's round is played to its win with fed
// inputs (a wait, then a walk to each star), opened from the win screen by touch, keys or a pad, driven by each of the
// bar's commands, and closed each way. It reads the tick, the speed, the play button's name, the HUD, the picture, the
// dots, the saves and the sounds.
import type { Page } from '@playwright/test'
import {
  type Way,
  backBy,
  changeFile,
  expect,
  frames,
  open,
  ownCopy,
  padPress,
  padStandIn,
  pressBy,
  screenIs,
  test,
} from '../lib/fixture.ts'
import { builtWithSix, closeSix, shellWords } from '../lib/six-languages.ts'

type Replay = { tick: number; first: number; last: number; speed: 'slow' | 'normal' | 'fast'; same: boolean | null }
const replay = (page: Page): Promise<Replay | null> =>
  page.evaluate(() => (window['__automata'] as unknown as { replay(): Replay | null }).replay())
/** The ids of the music tracks playing now. */
const musicIds = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    (window['__automata'] as unknown as { sound(): { tracks: { music: { id: string }[] } } })
      .sound()
      .tracks.music.map((track) => track.id),
  )
const isTouch = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)
const stars = async (page: Page): Promise<number> =>
  Number((await page.locator('.hud .chip', { hasText: 'Stars' }).locator('b').innerText()).replace(/\D/g, ''))
const playName = (page: Page): Promise<string | null> =>
  page.locator('.replay-bar button.play').getAttribute('aria-label')
const focusedName = (page: Page): Promise<string> =>
  page.evaluate(() =>
    (document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '').trim(),
  )
/** Everything the game keeps in the browser but the settings: the saves and their times. */
const kept = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(() =>
    Object.fromEntries(
      Object.keys(localStorage)
        .filter((key) => !key.endsWith(':settings'))
        .map((key) => [key, localStorage.getItem(key) ?? '']),
    ),
  )

/** The parts of the test game's flow file a test changes. */
type FlowFile = { screens: Record<string, { on: Record<string, string> }> }

const still = { down: [], sticks: {} }
/** A finger held on a point of the picture: the square walks to it. */
const to = (x: number, y: number) => ({ down: ['pointer'], sticks: { pointer: [x, y] } })

/**
 * A round long enough for a 5-second jump: 150 ticks standing still, then a walk to each star in turn.
 * The stars are caught far enough apart to leave more than 12 px between dots on the narrowest line.
 */
async function playRound(
  page: Page,
  built: string,
  query = '',
  flow?: (flow: FlowFile) => FlowFile,
): Promise<{ close(): Promise<void>; hash: string }> {
  const copy = await ownCopy(built)
  if (flow) changeFile(copy.dir, 'screens/flow.json', (file) => flow(file as FlowFile))
  await open(page, copy.url, query)
  await page.evaluate(() => window['__automata'].send('skip'))
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  await page.evaluate(
    (runs) => window['__automata'].feedRuns(runs),
    [
      [150, [still]],
      [95, [to(300, 160)]],
      [60, [to(420, 250)]],
      [400, [to(520, 90)]],
    ],
  )
  await screenIs(page, 'win')
  return { close: copy.close, hash: await page.evaluate(() => window['__automata'].hash()) }
}

/** Waits for the replay's tick to meet `wanted`. */
const tickIs = (page: Page, wanted: (now: Replay) => boolean): Promise<unknown> =>
  expect
    .poll(
      async () => {
        const now = await replay(page)
        return now !== null && wanted(now)
      },
      { timeout: 15_000 },
    )
    .toBe(true)

test('11: the line is a slider read as "N seconds of M", and with Read menus out loud it is said as it takes the focus', async ({
  page,
  served,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('automata:test-game:settings', JSON.stringify({ narrate: true }))
    const said: string[] = []
    Object.assign(window, { said })
    Object.defineProperty(window, 'speechSynthesis', {
      value: { speak: (line: SpeechSynthesisUtterance) => said.push(line.text), cancel: () => {} },
    })
  })
  const round = await playRound(page, served.built)
  try {
    test.skip(test.info().project.name !== 'computer', 'read on one profile')
    await page.getByRole('button', { name: 'Watch the replay' }).click()
    await page.keyboard.press('Space')
    const line = page.getByRole('slider', { name: 'Replay' })
    const at = (await replay(page)) as Replay
    const all = Math.floor((at.last - at.first) / 60)
    await expect(line).toHaveAttribute('aria-valuetext', new RegExp(`^\\d+ seconds of ${all}$`))
    await line.focus()
    const words = await line.getAttribute('aria-valuetext')
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { said: string[] }).said.at(-1) ?? ''))
      .toBe(`Replay, ${words}`)
  } finally {
    await round.close()
  }
})

test('10: a game whose flow handles watch-replay itself keeps the event: its own screen shows, and no replay opens', async ({
  page,
  served,
}) => {
  const round = await playRound(page, served.built, '', (flow) => {
    const win = flow.screens['win']
    if (win) win.on['watch-replay'] = 'credits'
    return flow
  })
  try {
    test.skip(test.info().project.name !== 'computer', 'the flow is read the same on every profile')
    await page.getByRole('button', { name: 'Watch the replay' }).click()
    await screenIs(page, 'credits')
    await expect(page.locator('.replay-bar')).toHaveCount(0)
    expect(await replay(page)).toBeNull()
  } finally {
    await round.close()
  }
})

const ways: Way[] = ['touch', 'keys', 'pad']
for (const way of ways)
  test(`10, 11: by ${way}, the replay opens from the win screen, shows the round, obeys each command and closes`, async ({
    page,
    served,
  }) => {
    test.setTimeout(90_000)
    if (way === 'pad') await padStandIn(page)
    const round = await playRound(page, served.built)
    try {
      const touch = await isTouch(page)
      test.skip(touch !== (way === 'touch'), 'touch is walked on touch profiles, keys and the pad on the others')
      // Open, the way this profile does: the replay plays from the round's start at Normal.
      await pressBy(page, way, 'Watch the replay')
      await expect(page.locator('.replay-bar')).toBeVisible()
      const opened = await replay(page)
      expect(opened?.speed).toBe('normal')
      // The HUD reads the replayed state: half a second in, fewer stars than at the end; the pause button is a cross.
      await page.waitForTimeout(500)
      expect(await stars(page)).toBeLessThan(3)
      await expect(page.locator('.hud button[aria-label="Close"]')).toBeVisible()
      await expect(page.locator('.automata-shell .touch')).toHaveCount(0)
      // The picture moves while it plays: two looks 3 s apart differ.
      const canvas = page.locator('canvas').first()
      const first = await canvas.screenshot()
      await page.waitForTimeout(3000)
      expect((await canvas.screenshot()).equals(first)).toBe(false)
      // It ends on the round's own last tick and hash, and says "Watch again".
      await tickIs(page, (now) => now.tick === now.last && now.same === true)
      expect(await stars(page)).toBe(3)
      expect(await playName(page)).toBe('Watch again')

      // Each command, the way this profile gives it.
      const press = async (command: 'play' | 'right' | 'left' | 'faster' | 'slower'): Promise<void> => {
        if (way === 'keys')
          return page.keyboard.press(
            { play: 'Space', right: 'ArrowRight', left: 'ArrowLeft', faster: 'ArrowUp', slower: 'ArrowDown' }[command],
          )
        if (way === 'pad') return padPress(page, { play: 0, right: 15, left: 14, faster: 5, slower: 4 }[command])
        const speedNow = (await replay(page))?.speed ?? 'normal'
        const order = ['slow', 'normal', 'fast'] as const
        if (command === 'play') return page.locator('.replay-bar button.play').tap()
        if (command === 'faster' || command === 'slower') {
          const next = order[order.indexOf(speedNow) + (command === 'faster' ? 1 : -1)] ?? speedNow
          return page.getByRole('radio', { name: { slow: 'Slow', normal: 'Normal', fast: 'Fast' }[next] }).tap()
        }
        // A tap on the line, 5 s on or back from where it is.
        const now = (await replay(page)) as Replay
        const box = (await page.locator('.replay-bar .line').boundingBox()) as { x: number; width: number; y: number }
        const target = Math.min(now.last, Math.max(now.first, now.tick + (command === 'right' ? 300 : -300)))
        const along = (target - now.first) / (now.last - now.first)
        return page.touchscreen.tap(box.x + 12 + along * (box.width - 24), box.y + 10)
      }
      // Watch again starts over and plays; the next press pauses.
      await press('play')
      await tickIs(page, (now) => now.tick < now.last)
      await press('play')
      await expect.poll(() => playName(page)).toBe('Play')
      // Back to the start, then a jump of 5 s: the tick is the round's first plus 300, the HUD shows that moment.
      await press('left')
      await press('left')
      await tickIs(page, (now) => now.tick === now.first)
      await press('right')
      if (way === 'touch') await tickIs(page, (now) => Math.abs(now.tick - (now.first + 300)) <= 3)
      else await tickIs(page, (now) => now.tick === now.first + 300)
      await frames(page)
      expect(await stars(page)).toBe(await page.evaluate(() => window['__automata'].state().game.score))
      // Faster, slower, slower: Fast, Normal, Slow; still paused, still at the same moment.
      const at = (await replay(page))?.tick
      await press('faster')
      await tickIs(page, (now) => now.speed === 'fast')
      await press('slower')
      await press('slower')
      await tickIs(page, (now) => now.speed === 'slow' && now.tick === at)
      expect(await playName(page)).toBe('Play')

      // Closes: the game is put back at the round's end, the win screen shows, and the focus is on the button.
      if (way === 'touch') await page.locator('.hud button[aria-label="Close"]').tap()
      else await backBy(page, way)
      await expect(page.locator('.replay-bar')).toHaveCount(0)
      expect(await replay(page)).toBeNull()
      await screenIs(page, 'win')
      expect(await page.evaluate(() => window['__automata'].hash())).toBe(round.hash)
      if (way !== 'touch') await expect.poll(() => focusedName(page)).toBe('Watch the replay')
    } finally {
      await round.close()
    }
  })

test("10: the browser's Back closes a replay, and the flow does not move while it shows", async ({ page, served }) => {
  const round = await playRound(page, served.built)
  try {
    test.skip(await isTouch(page), 'walked once, on the computer')
    await page.getByRole('button', { name: 'Watch the replay' }).click()
    await expect(page.locator('.replay-bar')).toBeVisible()
    // A flow event sent from outside does nothing while the replay shows.
    await page.evaluate(() => window['__automata'].send('main-menu'))
    await frames(page)
    expect(await replay(page)).not.toBeNull()
    await page.goBack()
    await expect(page.locator('.replay-bar')).toHaveCount(0)
    await screenIs(page, 'win')
    expect(await page.evaluate(() => window['__automata'].hash())).toBe(round.hash)
  } finally {
    await round.close()
  }
})

test('14, 15: a dot for each star caught; a replay writes no save, plays sounds at Normal only and leaves the music', async ({
  page,
  served,
}) => {
  test.setTimeout(60_000)
  const round = await playRound(page, served.built)
  try {
    test.skip(await isTouch(page), 'walked once, on the computer')
    const before = await kept(page)
    const music = await musicIds(page)
    // Every sound started since the page opened, music included: counted from here, the replay's own.
    const beforeReplay = await page.evaluate(() => window['__automata'].played())
    await page.getByRole('button', { name: 'Watch the replay' }).click()
    await expect(page.locator('.replay-bar')).toBeVisible()
    // Three stars, three checkpoints, three dots: far enough apart that none is left out.
    await expect(page.locator('.replay-bar .dot')).toHaveCount(3)
    // At Normal the three stars' sounds play again.
    await tickIs(page, (now) => now.tick === now.last)
    expect(await page.evaluate(() => window['__automata'].played())).toBeGreaterThanOrEqual(beforeReplay + 3)
    // At Fast, from the start again, none play.
    await page.keyboard.press('ArrowUp')
    const playedBefore = await page.evaluate(() => window['__automata'].played())
    await page.keyboard.press('Space')
    await tickIs(page, (now) => now.tick === now.last && now.speed === 'fast')
    expect(await page.evaluate(() => window['__automata'].played())).toBe(playedBefore)
    // Two jumps, then close: the saves are the same, and so is the music.
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Escape')
    await screenIs(page, 'win')
    expect(await kept(page)).toEqual(before)
    await expect(page.locator('.saving-words')).toHaveText('')
    expect(await musicIds(page)).toEqual(music)
  } finally {
    await round.close()
  }
})

test('12: on the computer, a jump lands in under 100 ms at the median of 20', async ({ page, served }) => {
  test.setTimeout(60_000)
  const round = await playRound(page, served.built)
  try {
    test.skip(test.info().project.name !== 'computer', 'measured on the computer profile only')
    await page.getByRole('button', { name: 'Watch the replay' }).click()
    await page.keyboard.press('Space')
    const times: number[] = []
    for (let n = 0; n < 20; n += 1) {
      const key = n % 2 === 0 ? 'ArrowRight' : 'ArrowLeft'
      // oxlint-disable-next-line no-await-in-loop -- one jump at a time, timed
      const took = await page.evaluate(async (pressed) => {
        const before = performance.now()
        const start = (window['__automata'] as unknown as { replay(): Replay | null }).replay()?.tick
        document.dispatchEvent(new KeyboardEvent('keydown', { key: pressed, bubbles: true }))
        const after = (window['__automata'] as unknown as { replay(): Replay | null }).replay()?.tick
        return after === start ? Number.POSITIVE_INFINITY : performance.now() - before
      }, key)
      times.push(took)
    }
    const median = times.toSorted((a, b) => a - b)[10] ?? Number.POSITIVE_INFINITY
    expect(median).toBeLessThan(100)
  } finally {
    await round.close()
  }
})

const hide = (page: Page, hidden: boolean): Promise<void> =>
  page.evaluate((now) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => now })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)

test('edge: a page hidden 2 s into a replay comes back paused where it was, with the saves unchanged', async ({
  page,
  served,
}) => {
  const round = await playRound(page, served.built)
  try {
    test.skip(await isTouch(page), 'walked once, on the computer')
    const before = await kept(page)
    await page.getByRole('button', { name: 'Watch the replay' }).click()
    await page.waitForTimeout(2000)
    await hide(page, true)
    const at = (await replay(page))?.tick
    await page.waitForTimeout(3000)
    await hide(page, false)
    await frames(page, 10)
    expect((await replay(page))?.tick).toBe(at)
    expect(await playName(page)).toBe('Play')
    expect(await kept(page)).toEqual(before)
  } finally {
    await round.close()
  }
})

test('edge: offline after the start, a round is played, watched with two jumps and closed, with no request', async ({
  page,
  served,
}) => {
  const copy = await ownCopy(served.built)
  try {
    await open(page, copy.url)
    test.skip(await isTouch(page), 'walked once, on the computer')
    const requests: string[] = []
    const failed: string[] = []
    await page.context().setOffline(true)
    page.on('request', (request) => requests.push(request.url()))
    page.on('requestfailed', (request) => failed.push(request.url()))
    await page.evaluate(() => window['__automata'].send('skip'))
    await page.evaluate(() => window['__automata'].send('new-game'))
    await screenIs(page, 'play')
    await page.evaluate(() =>
      window['__automata'].feedRuns([
        [60, [{ down: [], sticks: {} }]],
        [95, [{ down: ['pointer'], sticks: { pointer: [300, 160] } }]],
        [60, [{ down: ['pointer'], sticks: { pointer: [420, 250] } }]],
        [400, [{ down: ['pointer'], sticks: { pointer: [520, 90] } }]],
      ]),
    )
    await screenIs(page, 'win')
    await page.getByRole('button', { name: 'Watch the replay' }).click()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Escape')
    await screenIs(page, 'win')
    expect(failed).toEqual([])
    expect(requests).toEqual([])
  } finally {
    await page.context().setOffline(false)
    await copy.close()
  }
})

test('edge: a drag let go outside the bar, or taken by the browser, ends at the last moment it reached', async ({
  page,
  served,
}) => {
  const round = await playRound(page, served.built)
  try {
    // On the computer and on the tablet, where Safari's engine holds the handle with pointer capture: real presses.
    test.skip(test.info().project.name === 'small-phone', 'run on the computer and on the tablet')
    await page.getByRole('button', { name: 'Watch the replay' }).click()
    await page.keyboard.press('Space')
    const line = (await page.locator('.replay-bar .line').boundingBox()) as { x: number; y: number; width: number }
    const middle = { x: line.x + line.width / 2, y: line.y + 10 }
    // Pressed at the middle, dragged to the left end and let go far above the bar.
    await page.mouse.move(middle.x, middle.y)
    await page.mouse.down()
    await page.mouse.move(line.x + 12, middle.y, { steps: 4 })
    const reached = (await replay(page))?.tick
    await page.mouse.move(line.x + 12, 5, { steps: 2 })
    await page.mouse.up()
    expect((await replay(page))?.tick).toBe(reached)
    // The browser takes the finger: a cancel, and a move after it does nothing.
    await page.mouse.move(middle.x, middle.y)
    await page.mouse.down()
    const cancelled = (await replay(page))?.tick
    await page.locator('.replay-bar .line').dispatchEvent('pointercancel', { pointerId: 1 })
    await page.mouse.move(line.x + line.width - 12, middle.y, { steps: 4 })
    await page.mouse.up()
    expect((await replay(page))?.tick).toBe(cancelled)
  } finally {
    await round.close()
  }
})

/** The game's picture and the bar, as boxes on the page, and how the bar's parts measure. */
const measure = (page: Page) =>
  page.evaluate(() => {
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page, which has no outer scope to share
    const box = (e: Element | null) => e?.getBoundingClientRect() ?? null
    const bar = document.querySelector('.replay-bar')
    const controls = [...(bar?.querySelectorAll('button') ?? [])].map((e) => box(e) as DOMRect)
    // A row is a run of parts whose middles line up: the play button, the line and the speeds.
    const parts = ['button.play', '.line', '.speeds'].map((one) => box(bar?.querySelector(one) ?? null) as DOMRect)
    const rows = bar ? new Set(parts.map((r) => Math.round((r.top + r.bottom) / 20))).size : 0
    const words = [...(bar?.querySelectorAll('button, .time') ?? [])].map((e) => ({
      cut: e.scrollWidth > e.clientWidth + 1,
    }))
    // Every part of the bar inside the bar, and the bar inside the game's box: named, so a miss says which.
    const outer = box(bar)
    const game = box(document.querySelector('.automata-shell'))
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page, which has no outer scope to share
    const inside = (inner: DOMRect, around: DOMRect | null): boolean =>
      around !== null &&
      inner.left >= around.left - 0.5 &&
      inner.right <= around.right + 0.5 &&
      inner.top >= around.top - 0.5 &&
      inner.bottom <= around.bottom + 0.5
    const spilled = [...(bar?.querySelectorAll('button, .line, .time, .speeds') ?? [])]
      .filter((part) => !inside(part.getBoundingClientRect(), outer))
      .map((part) => (part.getAttribute('aria-label') ?? part.textContent ?? part.className).trim())
    if (outer && !inside(outer, game)) spilled.push('the bar, out of the game')
    return {
      picture: box(document.querySelector('canvas')),
      game: box(document.querySelector('.automata-shell')),
      bar: box(bar),
      line: box(bar?.querySelector('.line') ?? null),
      controls: controls.map((r) => ({ width: r.width, height: r.height })),
      rows,
      spilled,
      cut: words.some((word) => word.cut),
    }
  })

const looks = [
  { language: 'en', textSize: 0 },
  { language: 'es', textSize: 0 },
  { language: 'ja', textSize: 0 },
  { language: 'es', textSize: 2 },
  { language: 'ja', textSize: 2 },
  { language: 'pt', textSize: 2 },
]
const boxes = [
  { name: "this profile's size", viewport: null },
  { name: "the example's 212 px box", viewport: { width: 640, height: 212 } },
]
// The test game lists English and Spanish; the other languages are played on its six-language build.
test.afterAll(closeSix)
for (const { language, textSize } of looks)
  for (const box of boxes)
    test(`13: on ${box.name}, in ${language} at text ${textSize}, the bar never covers the picture and is whole`, async ({
      page,
      served,
    }) => {
      if (box.viewport) await page.setViewportSize(box.viewport)
      await page.addInitScript(
        (settings) => localStorage.setItem('automata:test-game:settings', JSON.stringify(settings)),
        { language, languagePicked: true, textSize },
      )
      const built = ['en', 'es'].includes(language) ? served.built : (await builtWithSix()).built
      const round = await playRound(page, built)
      try {
        const before = await measure(page)
        await page.evaluate(() => window['__automata'].send('watch-replay'))
        await expect(page.locator('.replay-bar')).toBeVisible()
        // The bar speaks this look's language, or the measure below would be of English.
        await expect(page.locator('.replay-bar .speeds button').first()).toHaveText(
          shellWords(language)['speedSlow'] ?? '',
        )
        await frames(page, 4)
        const now = await measure(page)
        const picture = now.picture as DOMRect
        const bar = now.bar as DOMRect
        const game = now.game as DOMRect
        expect(picture.bottom).toBeLessThanOrEqual(bar.top)
        expect(picture.height).toBeGreaterThanOrEqual(120)
        // Step 10c: the picture fills the room above the bar (the test game grows both ways), so it spans the box.
        expect(Math.abs(picture.left - game.left)).toBeLessThanOrEqual(0.5)
        expect(Math.abs(picture.width - game.width)).toBeLessThanOrEqual(0.5)
        expect(bar.left).toBeGreaterThanOrEqual(game.left - 0.5)
        expect(bar.right).toBeLessThanOrEqual(game.right + 0.5)
        expect(bar.bottom).toBeLessThanOrEqual(game.bottom + 0.5)
        for (const control of now.controls) {
          expect(control.width).toBeGreaterThanOrEqual(44)
          expect(control.height).toBeGreaterThanOrEqual(44)
        }
        expect((now.line as DOMRect).width).toBeGreaterThanOrEqual(120)
        expect(now.cut).toBe(false)
        expect(now.spilled).toEqual([])
        // One row in the 212 px box; two on a stage under 480 wide (the line and the time, then the buttons).
        const width = await page.evaluate(() => document.querySelector('canvas')?.parentElement?.clientWidth ?? 0)
        if (box.viewport) expect(now.rows).toBe(1)
        else if (width < 480) expect(now.rows).toBe(2)
        // Ended (a press at the line's right end), "Watch again" in place of play: the same holds.
        const line = now.line as DOMRect
        await page.mouse.click(line.right - 2, line.top + line.height / 2)
        await expect
          .poll(async () => {
            const at = await replay(page)
            return at !== null && at.tick >= at.last
          })
          .toBe(true)
        await frames(page, 4)
        const ended = await measure(page)
        expect(ended.spilled).toEqual([])
        expect(ended.cut).toBe(false)
        for (const control of ended.controls) {
          expect(control.width).toBeGreaterThanOrEqual(44)
          expect(control.height).toBeGreaterThanOrEqual(44)
        }
        expect((ended.picture as DOMRect).bottom).toBeLessThanOrEqual((ended.bar as DOMRect).top)
        if (box.viewport) expect(ended.rows).toBe(1)
        else if (width < 480) expect(ended.rows).toBe(2)
        // Closed, the picture is the size it was.
        await page.keyboard.press('Escape')
        await expect(page.locator('.replay-bar')).toHaveCount(0)
        await frames(page, 4)
        const after = (await measure(page)).picture as DOMRect
        expect(Math.round(after.height)).toBe(Math.round((before.picture as DOMRect).height))
      } finally {
        await round.close()
      }
    })

test('12: a round played at 70% Game speed plays back to the same hash', async ({ page, served }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => localStorage.setItem('automata:test-game:settings', JSON.stringify({ gameSpeed: 70 })))
  const round = await playRound(page, served.built)
  try {
    test.skip(await isTouch(page), 'walked once, on the computer')
    await page.getByRole('button', { name: 'Watch the replay' }).click()
    await page.keyboard.press('ArrowUp')
    await tickIs(page, (now) => now.tick === now.last && now.same === true)
  } finally {
    await round.close()
  }
})

test('C56: recorded talk commands advance a read-only box to the same outcome', async ({ page, game }) => {
  await open(page, game, '?story')
  await page.evaluate(() => {
    const api = window['__automata']
    api.send('skip')
    api.send('new-game')
  })
  await screenIs(page, 'play')
  await page.evaluate(
    (runs) => window['__automata'].feedRuns(runs),
    [
      [1, [{ down: ['use'], sticks: {} }]],
      [80, [still]],
      [1, [{ ...still, commands: [{ name: 'talk.next' }] }]],
      [80, [still]],
      [1, [{ ...still, commands: [{ name: 'talk.choose', params: { index: 1 } }] }]],
      [95, [to(300, 160)]],
      [60, [to(420, 250)]],
      [400, [to(520, 90)]],
    ],
  )
  await screenIs(page, 'win')
  await page.evaluate(() => window['__automata'].send('watch-replay'))
  const box = page.locator('.dialogue')
  await expect(box).toContainText('The bridge')
  await expect(box.locator('button')).toHaveCount(0)
  await expect(box).toContainText('Bring bread')
  await expect(box.locator('button')).toHaveCount(0)
  await tickIs(page, (now) => now.tick === now.last && now.same === true)
})
