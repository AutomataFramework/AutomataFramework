// Step 6, criteria 13 to 16: touch that forgives. A finger just past a button presses it, the nearer of two rings wins,
// the stick can come to the thumb, the buttons start where they never overlap, and lifting a second finger does not stop
// a walk. Chromium's fingers are real (its touch driver); WebKit's are pointer events sent where a finger would land.
import type { Page } from '@playwright/test'
import { gapBetween } from '../../src/touch-layout/places.ts'
import { checkTouchContrast } from '../lib/touch-contrast.ts'
import { ratio, toRgb } from '../lib/contrast.ts'
import {
  changeFile,
  expect,
  framed,
  frames,
  noticeStays,
  open,
  ownCopy,
  players,
  reopened,
  screenIs,
  sixButtons,
  standInPopup,
  test,
  walkTo,
  withSixButtons,
} from '../lib/fixture.ts'
import { fit } from '../lib/notice-page.ts'

type Point = { x: number; y: number }
type Circle = Point & { radius: number }

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const isTouch = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)
const ticks = (page: Page, n: number): Promise<void> =>
  page
    .evaluate(() => window['__automata'].state().tick)
    .then((from) => page.waitForFunction(([f, m]) => window['__automata'].state().tick >= f + m, [from, n] as const))
    .then(() => undefined)

// The test game with a second button, Run, after Jump; `floating` brings the stick to the thumb.
const jump = {
  id: 'jump',
  label: 'jump',
  kind: 'button',
  keys: ['Space'],
  pad: ['button:0'],
  canTap: true,
  mouse: ['click:right'],
}
const run = { id: 'run', label: 'Run', kind: 'button', keys: ['ShiftLeft'], pad: ['button:1'] }
const move = {
  id: 'move',
  label: 'move',
  kind: 'stick',
  keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
  pad: ['stick:left', 'dpad'],
}
async function gameWithRun(built: string, touchStick?: 'floating' | 'fixed') {
  const copy = await ownCopy(built)
  changeFile(copy.dir, 'config/controls.json', (file) => ({
    ...file,
    actions: [move, jump, run],
    ...(touchStick ? { touchStick } : {}),
  }))
  return copy
}

/** Opens the game with the on-screen controls showing (`?touch` on a computer) and starts a new one. */
async function play(page: Page, url: string): Promise<void> {
  await open(page, url, '?touch')
  await newGame(page)
}
/** Opens the game with the on-screen controls showing and answers the start-up questions, leaving the pop-ups up. */
async function openWithPopups(page: Page, url: string): Promise<void> {
  await open(page, url, '?touch', 'left')
  for (let tries = 0; tries < 40; tries += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one question at a time, looking after each
    const modal = page.locator('.automata-shell .modal button.primary')
    // oxlint-disable-next-line no-await-in-loop
    if ((await modal.count()) > 0) await modal.first().dispatchEvent('click')
    // oxlint-disable-next-line no-await-in-loop
    else if ((await page.evaluate(() => window['__automata'].screen())) === 'pick-language')
      // oxlint-disable-next-line no-await-in-loop
      await page.getByRole('button', { name: 'Go on', exact: true }).dispatchEvent('click')
    // oxlint-disable-next-line no-await-in-loop
    else if (await page.evaluate(() => window['__automata'].started)) break
    // oxlint-disable-next-line no-await-in-loop
    await frames(page, 2)
  }
}
async function newGame(page: Page): Promise<void> {
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await expect(page.locator('button.pad.stick')).toBeVisible()
}

/**
 * A layout the player kept, then the game again from its start. `where` gives each control's middle in the box's
 * pixels from the box's size (the stick's stays a share); kept places are shares of the box.
 */
async function keepLayout(page: Page, where: (box: { width: number; height: number }) => Point[]): Promise<void> {
  const box = await page.locator('.automata-shell .touch').evaluate((touch) => touch.getBoundingClientRect().toJSON())
  // Kept from the safe box's bottom corners (step 10c, criterion 10; was shares of the box): the stick's place is given
  // as shares, the others in px.
  const touch = where(box).map((at, index) => {
    const [x, y] = index === 0 ? [at.x * box.width, at.y * box.height] : [at.x, at.y]
    const from = x < box.width / 2 ? 'left' : 'right'
    return { from, across: from === 'left' ? x : box.width - x, up: box.height - y, size: 1 }
  })
  await page.evaluate((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), { touch })
  await page.reload()
  await reopened(page)
  await newGame(page)
}

/** Each on-screen control where it is drawn, in page pixels, in the controls file's order. */
const circles = (page: Page): Promise<Circle[]> =>
  page.locator('button.pad').evaluateAll((pads) =>
    pads.map((pad) => {
      const r = pad.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, radius: r.width / 2 }
    }),
  )
const held = (page: Page, nth: number): Promise<boolean> =>
  page
    .locator('button.pad')
    .nth(nth)
    .evaluate((pad) => pad.hasAttribute('data-held'))

/**
 * Fingers, each by its own number. In Chromium they are real touches; in WebKit, which lets no test hold a finger,
 * pointer events of kind touch go to whatever is under the point, as a browser sends them.
 */
async function fingers(page: Page, browserName: string) {
  if (browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page)
    const down = new Map<number, Point>()
    // A start or a move lists every finger down; an end lists only the fingers it lifts.
    const touches = (points: [number, Point][]) => points.map(([id, at]) => ({ ...at, id }))
    const sendAll = (type: 'touchStart' | 'touchMove') =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: touches([...down]) })
    return {
      press: (id: number, at: Point) => (down.set(id, at), sendAll('touchStart')),
      move: (id: number, at: Point) => (down.set(id, at), sendAll('touchMove')),
      lift: (id: number) => {
        const at = down.get(id) ?? { x: 0, y: 0 }
        down.delete(id)
        return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: touches([[id, at]]) })
      },
    }
  }
  const fire = (type: string, id: number, at: Point) =>
    page.evaluate(
      ({ kind, pointerId, x, y }) => {
        const own = window as unknown as { underFinger?: Record<number, Element | null> }
        own.underFinger ??= {}
        if (kind === 'pointerdown') own.underFinger[pointerId] = document.elementFromPoint(x, y)
        const init = { pointerId, pointerType: 'touch', bubbles: true, cancelable: true, clientX: x, clientY: y }
        own.underFinger[pointerId]?.dispatchEvent(new PointerEvent(kind, init))
      },
      { kind: type, pointerId: id, x: at.x, y: at.y },
    )
  const last = new Map<number, Point>()
  return {
    press: (id: number, at: Point) => (last.set(id, at), fire('pointerdown', id, at)),
    move: (id: number, at: Point) => (last.set(id, at), fire('pointermove', id, at)),
    lift: (id: number) => fire('pointerup', id, last.get(id) ?? { x: 0, y: 0 }),
  }
}

test('13: a finger 12 px past Jump jumps; where two rings meet the nearer button wins; a mouse never near-misses', async ({
  page,
  served,
  browserName,
}) => {
  const copy = await gameWithRun(served.built, 'fixed')
  try {
    await play(page, copy.url)
    const [, jumpAt] = await circles(page)
    // Jump now sits in the corner, so test the forgiving ring just above it.
    const outside = { x: jumpAt?.x ?? 0, y: (jumpAt?.y ?? 0) - (jumpAt?.radius ?? 0) - 12 }
    const before = (await players(page))[0]?.jumping ?? 0
    if (!(await isTouch(page))) {
      // A mouse click just past Jump is a click on the picture, never Jump.
      await page.mouse.click(outside.x, outside.y)
      await ticks(page, 5)
      expect((await players(page))[0]?.jumping).toBe(before)
      return
    }
    // The point is on the picture, so were the finger also taken for the picture's, the square would walk to it.
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, outside)).toBe('CANVAS')
    const square = (await players(page))[0]
    const finger = await fingers(page, browserName)
    await finger.press(1, outside)
    await ticks(page, 10)
    expect(await held(page, 1)).toBe(true)
    expect((await players(page))[0]).toMatchObject({ x: square?.x, y: square?.y })
    await finger.lift(1)
    await ticks(page, 1)
    expect((await players(page))[0]?.jumping).toBeGreaterThan(before)
    expect(await held(page, 1)).toBe(false)

    // A layout the player kept, Jump and Run side by side 20 px apart, so their rings meet between them.
    await keepLayout(page, (box) => [
      { x: 0.15, y: 0.78 },
      { x: box.width / 2 + 50, y: box.height / 2 },
      { x: box.width / 2 - 50, y: box.height / 2 },
    ])
    const [, jumpNow, runNow] = await circles(page)
    // 8 px left of the middle: 2 px past Run's edge, 18 px past Jump's; inside both rings, on neither button.
    const between = { x: ((jumpNow?.x ?? 0) + (runNow?.x ?? 0)) / 2 - 8, y: runNow?.y ?? 0 }
    expect(Math.hypot(between.x - (runNow?.x ?? 0), between.y - (runNow?.y ?? 0))).toBeGreaterThan(runNow?.radius ?? 0)
    const jumped = (await players(page))[0]?.jumping ?? 0
    const again = await fingers(page, browserName)
    await again.press(2, between)
    await ticks(page, 3)
    expect([await held(page, 1), await held(page, 2)]).toEqual([false, true])
    await again.lift(2)
    await ticks(page, 1)
    expect((await players(page))[0]?.jumping).toBe(jumped)
    expect(await held(page, 2)).toBe(false)
  } finally {
    await copy.close()
  }
})

/**
 * What keeps the on-screen controls from being 8 px apart, from the box's edges and from the pause button; and any
 * pop-up showing that meets a control or is not whole in the box (step 10c, criterion 12).
 */
const crowded = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    // oxlint-disable-next-line consistent-function-scoping -- it runs in the page, so it must be written inside it
    const rect = (one: Element | null) => one?.getBoundingClientRect() ?? new DOMRect()
    const box = rect(document.querySelector('.automata-shell .touch'))
    const pads = [...document.querySelectorAll('.automata-shell .touch button.pad')].map((pad) => rect(pad))
    // Every HUD chip, the pause button among them: no control comes within 8 px of one (the arc brief).
    const all = [...pads, ...[...document.querySelectorAll('.automata-shell .hud .chip')].map((chip) => rect(chip))]
    const popups = [...document.querySelectorAll('.automata-shell .popup')].map((popup) => rect(popup))
    const found = [`${pads.length} pads`, `${popups.length} pop-ups`]
    for (const popup of popups) {
      const whole =
        popup.left >= box.left && popup.top >= box.top && popup.right <= box.right && popup.bottom <= box.bottom
      if (!whole) found.push('a pop-up is not whole in the box')
      pads.forEach((pad, at) => {
        const meets =
          pad.left < popup.right && popup.left < pad.right && pad.top < popup.bottom && popup.top < pad.bottom
        if (meets) found.push(`a pop-up meets ${at}`)
      })
    }
    pads.forEach((one, at) => {
      const edge = Math.min(one.left - box.left, one.top - box.top, box.right - one.right, box.bottom - one.bottom)
      if (edge < 8) found.push(`${at} is ${edge} px from an edge`)
      for (const other of all.slice(at + 1)) {
        // Two controls are round, so the room between them is between their circles (the arc mockup); from the pause
        // button's box it is the room between the boxes.
        const round = pads.includes(other)
        const middles = Math.sqrt(
          (one.x + one.width / 2 - other.x - other.width / 2) ** 2 +
            (one.y + one.height / 2 - other.y - other.height / 2) ** 2,
        )
        const gap = Math.round(
          round
            ? middles - one.width / 2 - other.width / 2
            : Math.max(other.left - one.right, one.left - other.right, other.top - one.bottom, one.top - other.bottom),
        )
        if (gap < 8) found.push(`${at} and ${all.indexOf(other)} are ${gap} px apart`)
      }
    })
    return found
  })

test('15: the on-screen controls start apart, 8 px or more between any two, from the edges and the pause button (4-o)', async ({
  page,
  served,
}) => {
  const copy = await gameWithRun(served.built)
  // The same game shown as an example is: the top bar above it, and the page sized so the game's box is 212 px tall,
  // as an example's frame on a sideways small phone gives it.
  const example = await framed(served.built, { topBar: {} }, { actions: [move, jump, run] })
  try {
    await play(page, copy.url)
    expect(await crowded(page)).toEqual(['3 pads', '0 pop-ups'])
    await test.info().attach('controls', { body: await page.screenshot(), contentType: 'image/png' })

    await page.setViewportSize({ width: 640, height: 360 })
    await open(page, example.url, '?touch')
    await screenIs(page, 'play')
    const tall = await page.locator('.automata-shell .touch').evaluate((touch) => touch.clientHeight)
    await page.setViewportSize({ width: 640, height: 360 - tall + 212 })
    await expect.poll(() => page.locator('.automata-shell .touch').evaluate((touch) => touch.clientHeight)).toBe(212)
    await expect(page.getByRole('banner')).toBeVisible()
    await frames(page, 2)
    expect(await crowded(page)).toEqual(['3 pads', '0 pop-ups'])
    await test.info().attach('controls-in-the-212-px-box', { body: await page.screenshot(), contentType: 'image/png' })
  } finally {
    await copy.close()
    await example.close()
  }
})

// Step 10c, criterion 12: the same with six buttons and a pop-up up (a stand-in since step 10a made the no-graphics-card
// notice a full-screen page).
// The pop-up meets no control: sideways, upright on a small phone and in the example's 212 px box.
test('15, six buttons: the controls start apart and a pop-up showing meets none of them, in the 212 px box too', async ({
  page,
  served,
}) => {
  await standInPopup(page)
  await noticeStays(page)
  // Each visit here is a device that has not been told it may run slowly: that page is answered on the way in.
  await page.addInitScript(() => {
    const key = 'automata:test-game:settings'
    const kept = localStorage.getItem(key)
    if (kept) localStorage.setItem(key, JSON.stringify({ ...JSON.parse(kept), gpuNoted: false }))
  })
  const copy = await withSixButtons(served.built)
  const example = await framed(served.built, { topBar: {} }, { actions: sixButtons })
  try {
    // A small phone sideways and upright, a tablet upright and a computer with touch (the arc mockup's screens).
    for (const size of [
      { width: 640, height: 360 },
      { width: 360, height: 640 },
      { width: 810, height: 1080 },
      { width: 1280, height: 720 },
    ]) {
      // oxlint-disable-next-line no-await-in-loop -- one screen at a time
      await page.setViewportSize(size)
      // oxlint-disable-next-line no-await-in-loop
      await openWithPopups(page, copy.url)
      // oxlint-disable-next-line no-await-in-loop
      await newGame(page)
      // oxlint-disable-next-line no-await-in-loop
      await expect(page.locator('.automata-shell .popup')).toHaveCount(1)
      // oxlint-disable-next-line no-await-in-loop
      await frames(page, 2)
      // oxlint-disable-next-line no-await-in-loop
      expect(await crowded(page), `${size.width} by ${size.height}`).toEqual(['7 pads', '1 pop-ups'])
    }

    await page.setViewportSize({ width: 640, height: 360 })
    await openWithPopups(page, example.url)
    await screenIs(page, 'play')
    const tall = await page.locator('.automata-shell .touch').evaluate((touch) => touch.clientHeight)
    await page.setViewportSize({ width: 640, height: 360 - tall + 212 })
    await expect.poll(() => page.locator('.automata-shell .touch').evaluate((touch) => touch.clientHeight)).toBe(212)
    await expect(page.locator('.automata-shell .popup')).toHaveCount(1)
    await frames(page, 2)
    expect(await crowded(page)).toEqual(['7 pads', '1 pop-ups'])
    await test.info().attach('six-buttons-and-a-pop-up-in-the-212-px-box', {
      body: await page.screenshot(),
      contentType: 'image/png',
    })
  } finally {
    await copy.close()
    await example.close()
  }
})

// The arc mockup: the stick and the buttons are see-through rings, the game showing through; the main button lighter,
// with an inset ring; the stick's knob a soft see-through disc, 42 percent of the stick across.
test('15, the arc: the stick and buttons are see-through rings, the main one lighter, round the corner', async ({
  page,
  served,
}) => {
  const copy = await withSixButtons(served.built)
  try {
    await page.setViewportSize({ width: 640, height: 360 })
    await play(page, copy.url)
    await expect(page.locator('.automata-shell .touch .pad')).toHaveCount(7)
    const looks = await page.locator('.automata-shell .touch .pad').evaluateAll((pads) =>
      pads.map((pad) => {
        const style = getComputedStyle(pad)
        const knob = pad.querySelector('b')
        return {
          main: pad.classList.contains('main'),
          fill: style.backgroundColor,
          ring: `${style.borderTopWidth} ${style.borderTopColor}`,
          knob: knob
            ? `${Math.round((knob.offsetWidth / pad.clientWidth) * 100)}% ${getComputedStyle(knob).backgroundColor}`
            : '',
        }
      }),
    )
    const stick = { main: false, fill: 'rgba(15, 23, 42, 0.9)', ring: '2px rgb(255, 255, 255)' }
    const small = { ...stick, knob: '' }
    expect(looks).toEqual([
      {
        main: false,
        fill: 'rgba(8, 10, 14, 0.28)',
        ring: '0px rgb(244, 246, 249)',
        knob: '42% rgba(255, 255, 255, 0.8)',
      },
      { main: true, fill: 'rgba(8, 10, 14, 0.46)', ring: '0px rgb(244, 246, 249)', knob: '' },
      small,
      small,
      small,
      small,
      small,
    ])
    await test.info().attach('the-arc', { body: await page.screenshot(), contentType: 'image/png' })
  } finally {
    await copy.close()
  }
})

// Step 10c (the lead's call on c.4's Bigger text 2): where a pop-up cannot sit whole in play without meeting a control,
// it waits for the next screen (small-screens.spec.ts, the framed box with one button, keeps that case). Six buttons on
// the arc (the arc mockup) leave it room beside them in the 212 px box at Bigger text 2: it shows in play, whole, and
// meets none of them. On the old grid it waited here.
test('15, six buttons at Bigger text 2 in the 212 px box: the arc leaves the pop-up room, so it shows whole in play', async ({
  page,
  served,
}) => {
  await standInPopup(page)
  await page.addInitScript(() => {
    const key = 'automata:test-game:settings'
    const kept = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>
    localStorage.setItem(key, JSON.stringify({ ...kept, textSize: 2, gpuNoted: false }))
  })
  const example = await framed(served.built, { topBar: {} }, { actions: sixButtons })
  try {
    await page.setViewportSize({ width: 640, height: 360 })
    await openWithPopups(page, example.url)
    await screenIs(page, 'play')
    const tall = await page.locator('.automata-shell .touch').evaluate((touch) => touch.clientHeight)
    await page.setViewportSize({ width: 640, height: 360 - tall + 212 })
    await expect.poll(() => page.locator('.automata-shell .touch').evaluate((touch) => touch.clientHeight)).toBe(212)
    await expect(page.locator('.automata-shell .popup')).toBeVisible()
    await frames(page, 2)
    expect(await crowded(page)).toEqual(['7 pads', '1 pop-ups'])
    const top = await page.locator('.automata-shell .popup').evaluate((popup) => popup.getBoundingClientRect().top)
    const hud = await page
      .locator('.automata-shell .hud .chip')
      .evaluateAll((chips) => Math.max(...chips.map((chip) => chip.getBoundingClientRect().bottom)))
    expect(top).toBeGreaterThanOrEqual(hud)
    await test.info().attach('pop-up-in-play', { body: await page.screenshot(), contentType: 'image/png' })
  } finally {
    await example.close()
  }
})

// Review I1 (criterion 17): at Normal text the column pop-up fits the box but reached up beside the top HUD chip,
// over it (en with the dyslexia letters, 6.8 by 31.3 px; es, 0.3 px). Shown in play, a pop-up meets no HUD chip, no
// control and not the pause button; else it waits for the next screen.
type Look = { language: string; readableFont: boolean }
const normalTextPopup =
  (look: Look) =>
  async ({ page, served }: { page: Page; served: { built: string } }): Promise<void> => {
    await standInPopup(page)
    await page.addInitScript((wanted) => {
      const key = 'automata:test-game:settings'
      const kept = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>
      localStorage.setItem(key, JSON.stringify({ ...kept, ...wanted, textSize: 0, gpuNoted: false }))
    }, look)
    const example = await framed(served.built, { topBar: {} }, { actions: sixButtons })
    try {
      await page.setViewportSize({ width: 640, height: 360 })
      await openWithPopups(page, example.url)
      await screenIs(page, 'play')
      const tall = await page.locator('.automata-shell .touch').evaluate((touch) => touch.clientHeight)
      await page.setViewportSize({ width: 640, height: 360 - tall + 212 })
      await expect.poll(() => page.locator('.automata-shell .touch').evaluate((touch) => touch.clientHeight)).toBe(212)
      await expect(page.locator('.automata-shell .popup')).toHaveCount(1)
      await frames(page, 4)
      const meets = await page.evaluate(() => {
        const popup = document.querySelector('.automata-shell .popup') as HTMLElement
        if (getComputedStyle(popup).visibility === 'hidden') return ['waiting']
        const at = popup.getBoundingClientRect()
        return [...document.querySelectorAll('.automata-shell .hud .chip, .automata-shell .touch .pad')]
          .filter((one) => {
            const r = one.getBoundingClientRect()
            return r.left < at.right && at.left < r.right && r.top < at.bottom && at.top < r.bottom
          })
          .map((one) => (one.textContent ?? '').trim() || one.className.split(' ')[0])
      })
      expect(meets.filter((one) => one !== 'waiting')).toEqual([])
      await test.info().attach('in-play', { body: await page.screenshot(), contentType: 'image/png' })
      await send(page, 'pause')
      await screenIs(page, 'pause')
      await expect(page.locator('.automata-shell .popup')).toBeVisible()
    } finally {
      await example.close()
    }
  }
test(
  '15, six buttons at Normal text in the 212 px box, en with the dyslexia letters: a pop-up in play meets no HUD chip, control or Pause',
  normalTextPopup({ language: 'en', readableFont: true }),
)
test(
  '15, six buttons at Normal text in the 212 px box, es: a pop-up in play meets no HUD chip, control or Pause',
  normalTextPopup({ language: 'es', readableFont: false }),
)

test('16: holding the picture, a second finger pressing and lifting Jump does not stop the walk (4-h2)', async ({
  page,
  game,
  browserName,
}) => {
  await play(page, game)
  test.skip(!(await isTouch(page)), 'this profile has no touch screen')
  const canvas = await page.locator('canvas').boundingBox()
  const square = (await players(page))[0]
  // To the right of the square, on the picture, clear of every control's ring.
  const pictureAt = {
    x: (canvas?.x ?? 0) + (canvas?.width ?? 0) * 0.6,
    y: (canvas?.y ?? 0) + (canvas?.height ?? 0) * 0.3,
  }
  const finger = await fingers(page, browserName)
  await finger.press(1, pictureAt)
  await ticks(page, 10)
  const walking = (await players(page))[0]?.x ?? 0
  expect(walking).toBeGreaterThan(square?.x ?? 0)
  const [, jumpAt] = await circles(page)
  const jumpPoint = { x: jumpAt?.x ?? 0, y: jumpAt?.y ?? 0 }
  const jumped = (await players(page))[0]?.jumping ?? 0
  if (browserName === 'chromium') {
    await finger.press(2, jumpPoint)
    await ticks(page, 2)
    await finger.lift(2)
  } else await page.locator('button.pad.button').first().tap()
  await ticks(page, 2)
  // Jump was pressed and let go: it jumped, and is held no more.
  expect((await players(page))[0]?.jumping ?? 0).toBeGreaterThan(jumped)
  expect(await held(page, 1)).toBe(false)
  const lifted = (await players(page))[0]?.x ?? 0
  await ticks(page, 8)
  expect((await players(page))[0]?.x ?? 0).toBeGreaterThan(lifted)
  await finger.lift(1)
  await ticks(page, 2)
  const stopped = (await players(page))[0]?.x ?? 0
  await ticks(page, 10)
  expect((await players(page))[0]?.x).toBe(stopped)
})

test('14: a floating stick comes to the thumb, walks the square, and goes home when let go', async ({
  page,
  served,
  browserName,
}) => {
  const copy = await gameWithRun(served.built)
  try {
    await play(page, copy.url)
    test.skip(!(await isTouch(page)), 'this profile has no touch screen')
    const box = await page.locator('.automata-shell .touch').evaluate((touch) => touch.getBoundingClientRect().toJSON())
    const [home] = await circles(page)
    const thumb = { x: box.left + box.width * 0.25, y: box.top + box.height * 0.57 }
    // On the picture, right of the square: a picture finger there would walk the square to it.
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, thumb)).toBe('CANVAS')
    const square = (await players(page))[0]
    const finger = await fingers(page, browserName)
    await finger.press(1, thumb)
    await frames(page, 2)
    const [there] = await circles(page)
    expect(Math.abs((there?.x ?? 0) - thumb.x)).toBeLessThan(2)
    expect(Math.abs((there?.y ?? 0) - thumb.y)).toBeLessThan(2)
    // Held still under the thumb, the stick is not pushed and the finger is not the picture's: the square stays.
    await ticks(page, 10)
    expect((await players(page))[0]).toMatchObject({ x: square?.x, y: square?.y })
    // A part of the page losing focus is not the page losing it: the stick is still held, still under the thumb.
    await page.locator('[data-action=pause]').evaluate((pause: HTMLElement) => (pause.focus(), pause.blur()))
    await ticks(page, 2)
    expect(await held(page, 0)).toBe(true)
    expect(Math.abs(((await circles(page))[0]?.x ?? 0) - thumb.x)).toBeLessThan(2)
    const from = (await players(page))[0]?.x ?? 0
    await finger.move(1, { x: thumb.x + (home?.radius ?? 40), y: thumb.y })
    await ticks(page, 10)
    expect((await players(page))[0]?.x ?? 0).toBeGreaterThan(from)
    await test.info().attach('stick-under-thumb', { body: await page.screenshot(), contentType: 'image/png' })
    await finger.lift(1)
    await ticks(page, 1)
    const stopped = (await players(page))[0]?.x ?? 0
    // Looked at 0.5 s and 3 s after letting go: the stick is home and the square stands still.
    for (const wait of [500, 2500]) {
      // oxlint-disable-next-line no-await-in-loop -- real time must pass between the two looks
      await page.waitForTimeout(wait)
      // oxlint-disable-next-line no-await-in-loop
      const [now] = await circles(page)
      expect(Math.abs((now?.x ?? 0) - (home?.x ?? 0))).toBeLessThan(2)
      expect(Math.abs((now?.y ?? 0) - (home?.y ?? 0))).toBeLessThan(2)
      // oxlint-disable-next-line no-await-in-loop
      expect((await players(page))[0]?.x).toBe(stopped)
      // oxlint-disable-next-line no-await-in-loop
      await test.info().attach(`let-go-${wait}`, { body: await page.screenshot(), contentType: 'image/png' })
    }
  } finally {
    await copy.close()
  }
})

test('10-stick: 30 px above home in a small phone picture, a still thumb rests and a right push walks straight', async ({
  page,
  served,
  browserName,
}) => {
  const copy = await gameWithRun(served.built, 'floating')
  changeFile(copy.dir, 'content/level.json', (level) => ({ ...level, seconds: 120 }))
  try {
    await page.setViewportSize({ width: 360, height: 202 })
    await play(page, copy.url)
    test.skip(!(await isTouch(page)), 'this profile has no touch screen')
    const [home] = await circles(page)
    if (!home) throw new Error('Expected the stick')
    const finger = await fingers(page, browserName)
    // A press on the drawn disc also starts at rest at the new origin.
    if (browserName === 'chromium') {
      const [before] = await players(page)
      await finger.press(2, { x: home.x + 20, y: home.y })
      await ticks(page, 5)
      expect((await players(page))[0]?.x).toBe(before?.x)
      expect((await circles(page))[0]?.x).toBe(home.x + 20)
      await finger.lift(2)
      await ticks(page, 2)
    }
    const [start] = await players(page)
    if (!start) throw new Error('Expected the first player')
    const thumb = { x: home.x, y: home.y - 30 }
    await finger.press(1, thumb)
    await ticks(page, 10)
    expect((await players(page))[0]).toMatchObject({ x: start.x, y: start.y })
    expect((await circles(page))[0]).toMatchObject(thumb)
    await finger.move(1, { x: thumb.x + home.radius, y: thumb.y })
    await ticks(page, 10)
    const [walking] = await players(page)
    expect(walking?.x).toBeGreaterThan(start.x)
    expect(walking?.y).toBe(start.y)
    await test.info().attach('straight-right', { body: await page.screenshot(), contentType: 'image/png' })
    await finger.lift(1)
    await ticks(page, 2)
    expect(await held(page, 0)).toBe(false)
  } finally {
    await copy.close()
  }
})

test('13, never: no near miss while the layout editor is open, or for a finger on the pause button in a ring', async ({
  page,
  served,
  browserName,
}) => {
  const copy = await gameWithRun(served.built)
  try {
    await play(page, copy.url)
    test.skip(!(await isTouch(page)), 'this profile has no touch screen')
    const button = await page.locator('[data-action=pause]').evaluate((one) => one.getBoundingClientRect().toJSON())
    const touchBox = await page.locator('.automata-shell .touch').evaluate((t) => t.getBoundingClientRect().toJSON())
    // The layout editor: a finger just under Jump picks nothing and holds nothing; the stick stays the one picked.
    await page.evaluate(() => {
      for (const event of ['pause', 'settings', 'controls', 'move-controls']) window['__automata'].send(event)
    })
    await screenIs(page, 'move-controls')
    const [, editing] = await circles(page)
    // A finger, not a tap: WebKit moves a tap's own click onto the nearest button (its fat-finger aid), which picks
    // Jump through the browser and says nothing about the shell's near miss.
    const finger = await fingers(page, browserName)
    await finger.press(1, { x: editing?.x ?? 0, y: (editing?.y ?? 0) + (editing?.radius ?? 0) + 12 })
    await frames(page, 2)
    expect(await held(page, 1)).toBe(false)
    await finger.lift(1)
    await frames(page, 2)
    expect(await held(page, 1)).toBe(false)
    await expect(page.locator('button.pad').nth(0)).toHaveClass(/picked/)

    // Jump kept right under the pause button, so the pause button's lower half is inside Jump's ring. Step 10c: just
    // clear of the room the shell keeps for the pause button (the box's top 68 px, and 8 px), else the layout is shown
    // smaller and Jump moves away (was 8 px under the button itself).
    await keepLayout(page, (box) => [
      { x: 0.15, y: 0.78 },
      { x: button.left + button.width / 2 - touchBox.left, y: 68 + 8 + 40 + 1 },
      { x: box.width / 2, y: box.height * 0.9 },
    ])
    const [, jumpAt] = await circles(page)
    const onPause = { x: button.left + button.width / 2, y: button.bottom - 4 }
    expect(Math.hypot(onPause.x - (jumpAt?.x ?? 0), onPause.y - (jumpAt?.y ?? 0))).toBeLessThan(
      2 * (jumpAt?.radius ?? 0),
    )
    // A finger held on the pause button: Jump is never held, never jumps; lifted, it is a press of the pause button.
    const jumped = (await players(page))[0]?.jumping ?? 0
    await finger.press(1, onPause)
    await ticks(page, 10)
    expect(await held(page, 1)).toBe(false)
    expect((await players(page))[0]?.jumping).toBe(jumped)
    await finger.lift(1)
    // WebKit's stand-in finger makes no click; Chromium's real one presses the pause button.
    if (browserName === 'chromium') await screenIs(page, 'pause')
  } finally {
    await copy.close()
  }
})

const white: [number, number, number] = [255, 255, 255]
function onWhite(colour: string): [number, number, number] {
  const [red, green, blue, alpha = 1] = colour.match(/[\d.]+/g)!.map(Number)
  return [red!, green!, blue!].map((part) => part * alpha + 255 * (1 - alpha)) as [number, number, number]
}

test('touch rings and their labels stay readable on white and Paint fits the smaller ring', async ({
  page,
  served,
}) => {
  const example = await framed(
    served.built,
    { controlsBanner: true },
    {
      actions: [
        move,
        jump,
        { ...run, label: 'paint' },
        { ...run, id: 'spell', label: 'S · Spellcasting', keys: ['KeyS'], pad: ['button:3'] },
        { ...run, id: 'other', label: 'kick', touch: false, keys: ['KeyK'], pad: ['button:2'] },
      ],
    },
  )
  try {
    await page.setViewportSize({ width: 1080, height: 810 })
    await page.clock.install()
    await open(page, example.url, '?touch')
    await screenIs(page, 'play')
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    // Sample active buttons before the two-second idle fade, even on a slow browser.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500)
    await page.locator('.touch').dispatchEvent('pointerdown', { pointerType: 'touch' })
    await page.locator('.touch').dispatchEvent('pointerup', { pointerType: 'touch' })
    await page.clock.runFor(700)
    await expect(page.locator('.touch')).toHaveCSS('opacity', '1')
    const legend = page.locator('.slide').first().locator('.line')
    await expect(legend.locator('kbd')).toHaveText(['◎', 'Jump', 'Paint', 'Spellcasting'])
    await expect(legend.locator('.hint > span')).toHaveText(['Move', 'S · Spellcasting'])
    await page.clock.runFor(2500)
    await expect(page.locator('.touch')).toHaveCSS('opacity', '0.86')
    await checkTouchContrast(page, 'rgb(255, 255, 255)')
    await checkTouchContrast(page, 'rgb(156, 138, 106)')
    await checkTouchContrast(page, 'rgb(16, 24, 32)')
    await expect(legend.locator('kbd').last()).toHaveAttribute('aria-hidden', 'true')
    const buttons = page.locator('.touch .pad')
    await expect(buttons).toHaveCount(4)
    await expect(buttons.nth(2)).toHaveText('Paint')
    await expect(buttons.last()).toHaveText('Spellcasting')
    const looks = await buttons.evaluateAll((pads) =>
      pads.map((pad) => {
        const style = getComputedStyle(pad)
        const label = pad.querySelector('span')
        const text = label && getComputedStyle(label)
        return {
          edge: style.boxShadow,
          label: text && {
            stroke: text.webkitTextStrokeColor,
            width: text.webkitTextStrokeWidth,
            colour: text.color,
            order: text.paintOrder,
            size: parseFloat(text.fontSize),
            scale: new DOMMatrix(text.transform === 'none' ? undefined : text.transform).a,
          },
        }
      }),
    )
    expect(looks[1]!.label!.size).toBe(11)
    expect(looks[2]!.label!.size).toBeLessThanOrEqual(16)
    expect(looks[3]!.label!.size).toBeLessThan(looks[2]!.label!.size)
    for (const { label } of looks) if (label) expect(label.scale).toBeGreaterThanOrEqual(0.85)
    for (const { edge, label } of looks) {
      expect(edge).toContain('0px 0px 0px 2px')
      expect(ratio(onWhite(edge.match(/rgba?\([^)]+\)/)![0]), white)).toBeGreaterThanOrEqual(3)
      if (label) {
        expect(parseFloat(label.width)).toBeGreaterThanOrEqual(4)
        expect(label.order).toMatch(/^stroke/)
        expect(ratio(onWhite(label.stroke), toRgb(label.colour))).toBeGreaterThanOrEqual(4.5)
      }
    }
  } finally {
    await example.close()
  }
})

test('the saving sign clears Pause and every touch ring by 8 px in a short frame', async ({ page, served }) => {
  const example = await framed(
    served.built,
    { controlsBanner: true, topBar: {}, gpuWarning: false },
    { actions: sixButtons },
  )
  try {
    changeFile(example.dir, 'screens/hud.json', (hud) => ({
      ...hud,
      items: [{ type: 'text', label: 'stars', shows: 'game.score', where: 'top-right' }],
    }))
    await page.setViewportSize({ width: 640, height: 360 })
    await page.clock.install()
    await open(page, example.url, '?touch')
    await screenIs(page, 'play')
    await fit(page, { name: 'short frame', viewport: { width: 640, height: 360 }, framed: 212 })
    await expect(page.locator('.automata-shell')).toHaveCSS('height', '212px')
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500)
    await walkTo(page, 300, 160)
    const sign = page.locator('.automata-shell .saving')
    for (let step = 0; step < 60; step++) {
      // oxlint-disable-next-line no-await-in-loop -- stop the clock while the 350 ms sign is visible
      await page.clock.runFor(80)
      // oxlint-disable-next-line no-await-in-loop
      if (await sign.count()) break
    }
    await expect(sign).toBeVisible()
    const disc = (await sign.boundingBox())!
    const pause = (await page.locator('[data-action=pause]').boundingBox())!
    expect(pause.x - disc.x - disc.width).toBeGreaterThanOrEqual(8)
    const score = (await page.locator('.slot.top-right .chip').boundingBox())!
    expect(disc.x - score.x - score.width).toBeGreaterThanOrEqual(8)
    const pads = await page
      .locator('.touch .pad')
      .evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect().toJSON()))
    expect(pads).toHaveLength(7)
    for (const pad of pads) {
      const radius = pad.width / 2
      const gap =
        Math.hypot(pad.x + radius - disc.x - disc.width / 2, pad.y + radius - disc.y - disc.height / 2) -
        radius -
        disc.width / 2 -
        2
      expect(gap).toBeGreaterThanOrEqual(8)
    }
  } finally {
    await example.close()
  }
})

async function checkTouchChips(page: Page, height: number) {
  // Let the keyboard layout settle first. Showing the rings changes the space beside Pause without resizing the HUD.
  await page.keyboard.press('Shift')
  await page.setViewportSize({ width: 640, height })
  await expect(page.locator('.touch')).toHaveCount(0)
  await frames(page)
  await page.locator('canvas').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 1 })
  await page.locator('canvas').dispatchEvent('pointerup', { pointerType: 'touch', pointerId: 1 })
  await expect(page.locator('.touch')).toBeVisible()
  await frames(page)
  const boxes = await page
    .locator('.hud .chip')
    .evaluateAll((chips) => chips.map((chip) => chip.getBoundingClientRect().toJSON()))
  expect(boxes).toHaveLength(4)
  for (const [index, one] of boxes.entries())
    for (const other of boxes.slice(index + 1))
      expect(gapBetween(one, other), `HUD gap at 640 × ${height}`).toBeGreaterThanOrEqual(8)
}

for (const [language, textSize, contrast = 0, inset = 0] of [
  ['en', 0],
  ['en', 2],
  ['es', 0],
  ['es', 2],
  ['es', 2, 2],
  ['es', 2, 0, 24],
] as const)
  test(`three-digit HUD chips stay apart in short touch frames, ${language}, text ${textSize}, contrast ${contrast}, inset ${inset}`, async ({
    page,
    served,
  }) => {
    const copy = await framed(served.built, {})
    try {
      changeFile(copy.dir, 'screens/hud.json', (file) => ({
        ...file,
        items: ['top-left', 'top', 'top-right'].map((where) => ({
          type: 'text',
          shows: 'game.seconds',
          label: where === 'top' ? 'time' : 'stars',
          where,
        })),
      }))
      await page.addInitScript(
        (settings) => localStorage.setItem('automata:test-game:settings', JSON.stringify(settings)),
        { language, languagePicked: true, textSize, contrast },
      )
      await page.setViewportSize({ width: 640, height: 360 })
      await open(page, copy.url)
      await screenIs(page, 'play')
      await page.evaluate(async () => {
        await document.fonts.ready
      })
      await expect(page.locator('.hud .chip b')).toHaveText([/^\d{3}$/, /^\d{3}$/, /^\d{3}$/])
      if (inset) {
        await page.addStyleTag({ content: `:root { --automata-safe-right: ${inset}px }` })
        await expect(page.locator('[data-part=hud]')).toHaveCSS('right', `${inset}px`)
        expect((await page.locator('.hud').boundingBox())!.width).toBe(640 - inset)
      }
      await checkTouchChips(page, 360)
      await checkTouchChips(page, 212)
      await checkTouchChips(page, 183)
    } finally {
      await copy.close()
    }
  })

for (const language of ['en', 'es'])
  for (const textSize of [0, 2])
    test(`the touch legend explains every face without clipping, ${language}, text ${textSize}`, async ({
      page,
      served,
    }) => {
      const copy = await framed(
        served.built,
        { controlsBanner: true, gpuWarning: false, turnSideways: false },
        {
          actions: [
            move,
            jump,
            { ...run, label: 'spellcasting' },
            { ...run, id: 'paint', label: 'paint', keys: ['KeyP'], pad: ['button:3'] },
          ],
        },
      )
      try {
        await page.addInitScript(
          (settings) => localStorage.setItem('automata:test-game:settings', JSON.stringify(settings)),
          { language, languagePicked: true, textSize },
        )
        await page.setViewportSize({ width: 360, height: 640 })
        await open(page, copy.url, '?touch')
        await screenIs(page, 'play')
        const legend = page.locator('.line.legend')
        await expect(page.locator('.touch .pad')).toHaveCount(4)
        await page.evaluate(async () => {
          await document.fonts.ready
        })
        const check = async (width: number, height: number) => {
          await page.setViewportSize({ width, height })
          await frames(page, 5)
          const faces = await page.locator('.touch .pad').evaluateAll((pads) =>
            pads.map((pad) => {
              const face = pad.textContent!.trim() || '◎'
              return face === pad.ariaLabel ? face : `${face} ${pad.ariaLabel}`
            }),
          )
          await expect(legend.locator('.hint')).toHaveText(faces)
          expect(
            await legend.evaluate((line) => {
              const strip = line.closest('section')!.getBoundingClientRect()
              const box = line.getBoundingClientRect()
              return (
                getComputedStyle(line).maskImage === 'none' &&
                line.scrollWidth <= line.clientWidth &&
                line.scrollHeight <= line.clientHeight &&
                box.top >= strip.top &&
                box.bottom <= strip.bottom
              )
            }),
          ).toBe(true)
        }
        await check(360, 640)
        await check(640, 360)
        await check(1080, 810)
      } finally {
        await copy.close()
      }
    })

for (const axis of ['horizontal', 'vertical', undefined] as const)
  test(`G26 G27 G29: stick ring, legend and keys for ${axis ?? 'four directions'}`, async ({
    page,
    served,
    browserName,
  }) => {
    const vertical = axis === 'vertical'
    const keys = axis ? move.keys.slice(vertical ? 2 : 0, vertical ? 4 : 2) : move.keys
    const copy = await framed(served.built, { controlsBanner: true }, { actions: [{ ...move, axis, keys }, jump] })
    try {
      if (!vertical) changeFile(copy.dir, 'config/controls.json', (file) => ({ ...file, touchStick: 'fixed' }))
      await open(page, copy.url, '?touch')
      const ring = page.locator('button.pad.stick')
      await expect(ring.locator('svg')).toHaveCount(axis ? 1 : 0)
      const face = page.locator('.legend .face').first()
      if (axis) {
        await expect(face.locator('svg')).toBeAttached()
        expect(await face.locator('path').getAttribute('transform')).toBe(vertical ? 'rotate(90 12 12)' : null)
      } else await expect(face).toHaveText('◎')
      await expect(page.locator('.automata-controls-banner .slide').last()).toContainText(
        axis ? (vertical ? 'Up and down arrows' : 'Left and right arrows') : 'Arrows',
      )
      const [home] = await circles(page)
      if (!home) throw new Error('Missing stick')
      const finger = await fingers(page, browserName)
      const box = await page.locator('.automata-shell .touch').boundingBox()
      if (!box) throw new Error('Missing touch surface')
      const at = vertical ? { x: box.x + box.width / 4, y: box.y + box.height * 0.57 } : home
      // Synthetic WebKit touches cannot capture a pointer. Start in the forgiving area just outside the disc.
      const start = browserName === 'webkit' && !vertical ? { x: at.x, y: at.y - home.radius - 8 } : at
      await finger.press(1, start)
      // The first touch switches the desktop banner to its shorter touch slide and moves the fixed ring.
      await expect(page.locator('.automata-controls-banner')).toHaveAttribute('data-slide', 'touch')
      const centre = vertical ? at : (await circles(page))[0]!
      await finger.move(1, { x: centre.x + home.radius + 2, y: centre.y - home.radius - 2 })
      await frames(page, 3)
      const knob = await ring.locator('b').boundingBox()
      if (!knob) throw new Error('Missing knob')
      const dx = knob.x + knob.width / 2 - centre.x
      const dy = knob.y + knob.height / 2 - centre.y
      await finger.lift(1)
      if (axis) {
        expect(Math.abs(vertical ? dx : dy)).toBeLessThan(2)
        expect(Math.abs((vertical ? -dy : dx) - home.radius * 0.6)).toBeLessThan(2)
      } else {
        expect(dx).toBeGreaterThan(0)
        expect(dy).toBeLessThan(0)
      }
    } finally {
      await copy.close()
    }
  })
