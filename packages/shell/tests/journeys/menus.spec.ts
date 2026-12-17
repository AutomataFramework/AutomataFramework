// The menus by keys: every part that takes the focus shows its whole focus ring, never cut off by the list or card it
// sits in, and a menu of actions keeps every label in the middle of its button, a row that opens a screen included.
// A held arrow or d-pad repeats after a wait, the right stick scrolls a long list, and a screen that opens takes the
// focus without the move tick.
import type { Page } from '@playwright/test'
import { expect, frames, open, padPress, padStandIn, pause, screenIs, test } from '../lib/fixture.ts'

const settle = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
const go = async (page: Page, ...events: string[]): Promise<void> => {
  for (const event of events)
    // oxlint-disable-next-line no-await-in-loop -- one screen after another
    await page.evaluate((e) => window['__automata'].send(e), event)
  await settle(page)
}

/**
 * Where the focused part's ring is cut: how many pixels of it fall outside each box above it that hides what overflows.
 * The ring is the shape's `.ring` path grown by half its stroke, or the CSS outline where a part has no shape. Empty
 * when the whole ring shows.
 */
const cut = (page: Page) =>
  page.evaluate(() => {
    const focused = document.activeElement as HTMLElement | null
    // Tab also walks out of the game to the page around it: that is not one of the shell's parts.
    if (!focused?.closest('.automata-shell')) return null
    if (!focused.matches(':focus-visible')) return { name: focused.textContent ?? '', cuts: ['focus not shown'] }
    const name = (focused.getAttribute('aria-label') ?? focused.textContent ?? '').replace(/\s+/g, ' ').trim()
    const own = [...focused.children].find((c) => c.matches('svg.shape'))
    const ring = (own ?? focused.closest('.slider')?.querySelector(':scope > svg.shape'))?.querySelector('.ring')
    let box: { left: number; right: number; top: number; bottom: number }
    if (ring && getComputedStyle(ring).stroke !== 'none') {
      const r = ring.getBoundingClientRect()
      const half = Number.parseFloat(getComputedStyle(ring).strokeWidth) / 2
      box = { left: r.left - half, right: r.right + half, top: r.top - half, bottom: r.bottom + half }
    } else {
      const s = getComputedStyle(focused)
      if (s.outlineStyle === 'none') return { name, cuts: ['no ring and no outline'] }
      const grow = Number.parseFloat(s.outlineOffset) + Number.parseFloat(s.outlineWidth)
      const r = focused.getBoundingClientRect()
      box = { left: r.left - grow, right: r.right + grow, top: r.top - grow, bottom: r.bottom + grow }
    }
    const cuts: string[] = []
    for (let e = focused.parentElement; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e)
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue
      const r = e.getBoundingClientRect()
      const over = Math.max(r.left - box.left, box.right - r.right, r.top - box.top, box.bottom - r.bottom)
      if (over > 0.5) cuts.push(`${e.className || e.tagName}: ${over.toFixed(1)} px`)
    }
    return { name, cuts }
  })

/** Tabs through every part of the screen on show and gathers each one whose ring is cut. */
async function everyRing(page: Page, screen: string): Promise<string[]> {
  const found: string[] = []
  const seen = new Set<string>()
  for (let i = 0; i < 30; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one key at a time, looking after each
    await page.keyboard.press('Tab')
    // oxlint-disable-next-line no-await-in-loop
    await settle(page)
    // oxlint-disable-next-line no-await-in-loop
    const now = await cut(page)
    if (now === null) continue
    if (seen.has(now.name)) break
    seen.add(now.name)
    for (const c of now.cuts) found.push(`${screen} / ${now.name}: ${c}`)
  }
  expect(seen.size).toBeGreaterThan(0)
  return found
}

test('every focus ring shows whole on each menu, by keys', async ({ page, game }) => {
  await open(page, game)
  await go(page, 'skip')
  await screenIs(page, 'menu')
  const cuts = [...(await everyRing(page, 'menu'))]
  await go(page, 'settings')
  cuts.push(...(await everyRing(page, 'settings')))
  for (const screen of ['sound', 'controls', 'accessibility', 'language']) {
    // oxlint-disable-next-line no-await-in-loop -- one screen after another
    await go(page, screen)
    // oxlint-disable-next-line no-await-in-loop
    cuts.push(...(await everyRing(page, screen)))
    // oxlint-disable-next-line no-await-in-loop
    await go(page, 'back')
  }
  await go(page, 'back', 'new-game')
  await screenIs(page, 'play')
  await pause(page)
  await screenIs(page, 'pause')
  await settle(page)
  cuts.push(...(await everyRing(page, 'pause')))
  expect(cuts).toEqual([])
})

/** How far each button's label sits from the middle of its button, in pixels, on the screen on show. */
const offCentre = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.screen button.item')].map((b) => {
      const box = b.getBoundingClientRect()
      const label = (b.querySelector('.lbl') ?? b).getBoundingClientRect()
      return {
        name: b.querySelector('.lbl')?.textContent?.trim() ?? '',
        off: Math.round(Math.abs(label.left + label.width / 2 - (box.left + box.width / 2))),
      }
    }),
  )

test('a menu of actions centres every label, the row that opens Settings too', async ({ page, game }) => {
  await open(page, game)
  await go(page, 'skip')
  await screenIs(page, 'menu')
  const menu = await offCentre(page)
  expect(menu.map((b) => b.name)).toContain('Settings')
  expect(menu.filter((b) => b.off > 1)).toEqual([])
  // The ">" that says Settings opens a screen still shows, at the right end of its button.
  const chevron = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.screen button.item.nav')].find((e) => e.textContent?.includes('Settings'))
    const c = b?.querySelector('.chev')?.getBoundingClientRect()
    const r = b?.getBoundingClientRect()
    return c && r ? { shows: c.width > 0, fromRight: r.right - c.right, middle: c.left > r.left + r.width / 2 } : null
  })
  expect(chevron?.shows).toBe(true)
  expect(chevron?.middle).toBe(true)
  await go(page, 'new-game')
  await screenIs(page, 'play')
  await pause(page)
  await screenIs(page, 'pause')
  await settle(page)
  const paused = await offCentre(page)
  expect(paused.map((b) => b.name)).toEqual(['Resume', 'Save', 'Load', 'Settings', 'Main menu'])
  expect(paused.filter((b) => b.off > 1)).toEqual([])
})

test('a list of settings keeps its rows lined up on the left, the rows that open a screen too', async ({
  page,
  game,
}) => {
  await open(page, game)
  await go(page, 'skip', 'settings')
  const lefts = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.screen .items > .item')].map((b) =>
      Math.round((b.querySelector('.lbl') ?? b).getBoundingClientRect().left),
    ),
  )
  expect(lefts.length).toBeGreaterThan(3)
  expect(new Set(lefts).size).toBe(1)
})

type Hold = { moves: number[]; frameTimes: number[] }

/** Stop sampling frames on release, but keep counting focus moves to catch any later repeats. */
async function watchMoves(page: Page) {
  const watch = await page.evaluateHandle(() => {
    const moves: number[] = []
    const frameTimes: number[] = []
    document.addEventListener('focusin', () => moves.push(performance.now()))
    function recordFrame(time: number): void {
      frameTimes.push(time)
      frame = requestAnimationFrame(recordFrame)
    }
    let frame = requestAnimationFrame(recordFrame)
    return {
      moves,
      stopFrames(): Hold {
        cancelAnimationFrame(frame)
        return { moves, frameTimes }
      },
    }
  })
  return {
    moveTimes: () => watch.evaluate((record) => record.moves),
    waitForRepeats: () => page.waitForFunction((record) => record.moves.length >= 6, watch),
    stopFrames: () => watch.evaluate((record) => record.stopFrames()),
  }
}

/** The longest single frame that overlaps this move interval, including a frame that straddles either end. */
function maxFrameGap(frameTimes: number[], from: number, to: number): number {
  let longest = 0
  let previous: number | undefined
  for (const time of frameTimes) {
    if (previous !== undefined && previous <= to && time >= from) longest = Math.max(longest, time - previous)
    previous = time
  }
  return longest
}

/** A slow frame repeats once without catching up. Frames up to 50 ms leave both upper bounds unchanged. */
function heldLikeAPerson({ moves, frameTimes }: Hold): void {
  const gaps = moves.slice(1).map((next, index) => {
    const previous = moves[index] ?? 0
    return { elapsed: Math.round(next - previous), longestFrame: maxFrameGap(frameTimes, previous, next) }
  })
  expect(gaps.length).toBeGreaterThanOrEqual(5)
  const repeats = `a repeat ${gaps.map((gap) => gap.elapsed).join(', ')}`
  for (const [index, { elapsed, longestFrame }] of gaps.entries()) {
    if (index === 0) {
      expect(elapsed, 'the wait before the first repeat').toBeGreaterThanOrEqual(780)
      expect(elapsed, 'the wait before the first repeat').toBeLessThan(Math.max(1000, 800 + longestFrame + 150))
    } else {
      expect(elapsed, repeats).toBeGreaterThanOrEqual(40)
      expect(elapsed, repeats).toBeLessThan(Math.max(200, longestFrame + 150))
    }
  }
}

/** Holds or lets go of a stand-in pad button, or pushes its right stick down by `down`. */
const padSet = (page: Page, change: { button?: number; down?: boolean; rightStick?: number }): Promise<void> =>
  page.evaluate((c) => {
    const pad = (
      window as unknown as Record<string, { buttons: { pressed: boolean; value: number }[]; axes: number[] }>
    )['__pad']
    if (!pad) return
    const one = c.button === undefined ? undefined : pad.buttons[c.button]
    if (one) Object.assign(one, { pressed: c.down, value: c.down ? 1 : 0 })
    if (c.rightStick !== undefined) pad.axes = [0, 0, 0, c.rightStick]
  }, change)

test('holding an arrow on a menu moves once, waits, then keeps moving until it is let go', async ({ page, game }) => {
  await open(page, game)
  test.skip(await page.evaluate(() => 'ontouchstart' in window), 'the arrows are held on the computer')
  await page.keyboard.press('Enter')
  await screenIs(page, 'menu')
  await page.waitForFunction(() => document.activeElement?.matches('button.item'))
  const { moveTimes, waitForRepeats, stopFrames } = await watchMoves(page)
  // The computer's own key repeat does nothing: the shell keeps its own beat, the same for keys and pads.
  await page.evaluate(() =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', repeat: true, bubbles: true })),
  )
  await frames(page, 5)
  expect(await moveTimes()).toEqual([])
  await page.keyboard.down('ArrowDown')
  await waitForRepeats()
  await page.keyboard.up('ArrowDown')
  const held = await stopFrames()
  heldLikeAPerson(held)
  await frames(page, 10)
  expect((await moveTimes()).length, 'no move after the arrow is let go').toBeLessThanOrEqual(held.moves.length + 1)
  const after = (await moveTimes()).length
  await frames(page, 10)
  expect((await moveTimes()).length).toBe(after)
})

test('holding the d-pad on a menu moves once, waits, then keeps moving until it is let go', async ({ page, game }) => {
  await padStandIn(page)
  await open(page, game)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  const { moveTimes, waitForRepeats, stopFrames } = await watchMoves(page)
  await padSet(page, { button: 13, down: true })
  await waitForRepeats()
  await padSet(page, { button: 13, down: false })
  const held = await stopFrames()
  heldLikeAPerson(held)
  await frames(page, 10)
  const after = (await moveTimes()).length
  expect(after, 'no move after the d-pad is let go').toBeLessThanOrEqual(held.moves.length + 1)
  await frames(page, 10)
  expect((await moveTimes()).length).toBe(after)
})

test('the right stick scrolls a long list down and back up, and stops when it is let go', async ({ page, game }) => {
  await padStandIn(page)
  // A short stage, so the settings list is longer than its card on every device.
  await page.setViewportSize({ width: 360, height: 420 })
  await open(page, game)
  await go(page, 'skip', 'settings')
  const top = (): Promise<number> => page.evaluate(() => document.querySelector('.view .items')?.scrollTop ?? -1)
  expect(
    await page.evaluate(() => {
      const list = document.querySelector('.view .items')
      return list ? list.scrollHeight - list.clientHeight : 0
    }),
    'the list is longer than its card',
  ).toBeGreaterThan(40)
  expect(await top()).toBe(0)
  await padSet(page, { rightStick: 1 })
  await page.waitForFunction(() => (document.querySelector('.view .items')?.scrollTop ?? 0) > 30)
  await padSet(page, { rightStick: 0 })
  await frames(page, 3)
  const stopped = await top()
  await frames(page, 10)
  expect(await top(), 'a resting stick does not scroll').toBe(stopped)
  await padSet(page, { rightStick: -1 })
  await page.waitForFunction(() => document.querySelector('.view .items')?.scrollTop === 0)
  await padSet(page, { rightStick: 0 })
})

/** Puts stand-in tones in the page, with Helper sounds on, so the test reads which tones played. */
async function toneStandIn(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('automata:test-game:settings', JSON.stringify({ soundCues: true }))
    const tones: number[] = []
    Object.assign(window, { tones })
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (this: OscillatorNode, when?: number) {
      tones.push(Math.round(this.frequency.value))
      return start.call(this, when)
    }
  })
}
/** How many times the move tone has played. */
const ticks = async (page: Page): Promise<number> =>
  (await page.evaluate(() => (window as unknown as { tones: number[] }).tones)).filter((pitch) => pitch === 660).length
const landed = (page: Page, screen: string): Promise<unknown> =>
  page.waitForFunction(
    (name) => document.activeElement?.closest(`section.screen[aria-label="${name}"]`) !== null,
    screen,
  )

test('a screen that opens takes the focus quietly; only the player moving it ticks, by keys', async ({
  page,
  game,
}) => {
  await toneStandIn(page)
  await open(page, game)
  test.skip(await page.evaluate(() => 'ontouchstart' in window), 'the focus is walked by keys on the computer')
  await page.keyboard.press('Enter')
  await screenIs(page, 'menu')
  await landed(page, 'Test Game')
  await frames(page, 5)
  expect(await ticks(page), 'the menu took the focus quietly').toBe(0)
  await page.keyboard.press('ArrowDown')
  await expect.poll(() => ticks(page)).toBe(1)
  // Tab moves the focus too: back to New game, and on to Settings again.
  await page.keyboard.press('Shift+Tab')
  await expect.poll(() => ticks(page)).toBe(2)
  await page.keyboard.press('Tab')
  await expect.poll(() => ticks(page)).toBe(3)
  await page.keyboard.press('Enter')
  await screenIs(page, 'settings')
  await landed(page, 'Settings')
  await frames(page, 5)
  expect(await ticks(page), 'Settings took the focus quietly').toBe(3)
  await page.keyboard.press('Escape')
  await screenIs(page, 'menu')
  await landed(page, 'Test Game')
  await frames(page, 5)
  expect(await ticks(page), 'Settings and the menu again took the focus quietly').toBe(3)
})

test('a screen that opens takes the focus quietly; only the player moving it ticks, by pad', async ({ page, game }) => {
  await padStandIn(page)
  await toneStandIn(page)
  await open(page, game)
  await padPress(page, 0)
  await screenIs(page, 'menu')
  await landed(page, 'Test Game')
  await frames(page, 5)
  expect(await ticks(page), 'the menu took the focus quietly').toBe(0)
  await padPress(page, 13)
  await expect.poll(() => ticks(page)).toBe(1)
  await padPress(page, 0)
  await screenIs(page, 'settings')
  await landed(page, 'Settings')
  await padPress(page, 1)
  await screenIs(page, 'menu')
  await landed(page, 'Test Game')
  await frames(page, 5)
  expect(await ticks(page), 'Settings and the menu again took the focus quietly').toBe(1)
})

test('a stick held while walking does not run the focus off Resume when the game pauses', async ({ page, game }) => {
  await padStandIn(page)
  await open(page, game)
  await go(page, 'skip', 'new-game')
  await screenIs(page, 'play')
  await page.evaluate(() => {
    const pad = (window as unknown as Record<string, { axes: number[] }>)['__pad']
    if (pad) pad.axes = [0, 1, 0, 0]
  })
  // Walk for longer than the wait (72 ticks at 60 a second), so a repeat that kept counting in play would be due.
  const start = await page.evaluate(() => window['__automata'].state().tick)
  await page.waitForFunction((from) => window['__automata'].state().tick >= from + 72, start)
  const { stopFrames } = await watchMoves(page)
  await padPress(page, 9)
  await screenIs(page, 'pause')
  // Still held for the pause screen's first frames, where a repeat that kept counting in play would fire at once; then
  // let go, before the screen's own wait (800 ms of real time) could end on a slow machine (flaky record 12-08).
  await frames(page, 3)
  await page.evaluate(() => {
    const pad = (window as unknown as Record<string, { axes: number[] }>)['__pad']
    if (pad) pad.axes = [0, 0, 0, 0]
  })
  await landed(page, 'Paused')
  await frames(page, 20)
  expect(await page.evaluate(() => document.activeElement?.textContent?.trim()), 'the focus stays on Resume').toBe(
    'Resume',
  )
  expect((await stopFrames()).moves.length, 'only the pause screen taking the focus').toBeLessThanOrEqual(1)
})
