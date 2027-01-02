// Step 10c, criteria 6 and 7 (cases 1 and 2; part c's cases 3 to 5 follow): a game fills the screen it is on, with
// no black bars and nothing stretched, and everything a player reads or presses sits in one safe box. Every number
// here is measured on the page: the boxes by their places, the colours from a picture of the page.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { firstPlaces } from '../../src/touch-layout/places.ts'
import { keep } from '../lib/notice-page.ts'
import {
  changeFile,
  expect,
  frames,
  noticeStays,
  keptSettings,
  open,
  ownCopy,
  players,
  reopened,
  screenIs,
  standInPopup,
  test,
  sixButtons,
  withSixButtons,
} from '../lib/fixture.ts'

type Box = { left: number; top: number; width: number; height: number }
type Insets = { top: number; right: number; bottom: number; left: number }
type Seen = { scale: number; canvas: Box; view: { left: number; top: number; right: number; bottom: number } }

/** The test game's own size, sky and ground (its `draw`), and the mark it draws at 0, 0 with `?mark`. */
const size = { width: 640, height: 360 }
const sky = [0x1c, 0x2b, 0x3a]
const ground = [0x2f, 0x4a, 0x3a]
const mark = [0xff, 0x00, 0xff]

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)

/** A finger held on a point of the picture: the square walks to it. */
const to = (x: number, y: number) => ({ down: ['pointer'], sticks: { pointer: [x, y] } })

/** The page's own word for the notch's room on each side, as a wrapped app or a phone with a notch gives it. */
const notch = (page: Page, insets: Insets): Promise<unknown> =>
  page.addInitScript((sides) => {
    const set = (): void => {
      for (const [side, px] of Object.entries(sides))
        document.documentElement.style.setProperty(`--automata-safe-${side}`, `${px}px`)
    }
    if (document.documentElement) set()
    else document.addEventListener('DOMContentLoaded', set)
  }, insets)

/** Opens the game, starts a new one and waits for play. */
async function play(page: Page, url: string, query = ''): Promise<void> {
  await open(page, url, query)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await frames(page, 4)
}

const boxOf = (page: Page, selector: string): Promise<Box> =>
  page
    .locator(selector)
    .first()
    .evaluate((part) => {
      const r = part.getBoundingClientRect()
      return { left: r.left, top: r.top, width: r.width, height: r.height }
    })

/** Every part matching `selector` that shows, by its measured box. */
const shown = (page: Page, selector: string): Promise<(Box & { name: string })[]> =>
  page.locator(selector).evaluateAll((parts) =>
    parts
      .map((part) => {
        const r = part.getBoundingClientRect()
        const name = part.getAttribute('aria-label') ?? part.className
        return { name, left: r.left, top: r.top, width: r.width, height: r.height }
      })
      .filter((part) => part.width > 0 && part.height > 0),
  )

/** Which of `parts` are not whole inside `safe` (half a pixel of rounding allowed). */
const outside = (parts: (Box & { name: string })[], safe: Box): string[] =>
  parts
    .filter(
      (part) =>
        part.left < safe.left - 0.5 ||
        part.top < safe.top - 0.5 ||
        part.left + part.width > safe.left + safe.width + 0.5 ||
        part.top + part.height > safe.top + safe.height + 0.5,
    )
    .map((part) => `${part.name} at ${Math.round(part.left)},${Math.round(part.top)} ${part.width}x${part.height}`)

/** The colours at `points` of the page, from a picture of it: what the player sees, the soft copy's blur included. */
async function colours(page: Page, points: [number, number][]): Promise<number[][]> {
  const shot = (await page.screenshot()).toString('base64')
  return page.evaluate(
    async ([png, at]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const canvas = document.createElement('canvas')
      Object.assign(canvas, { width: image.width, height: image.height })
      const pen = canvas.getContext('2d') as CanvasRenderingContext2D
      pen.drawImage(image, 0, 0)
      const scale = image.width / innerWidth
      return at.map(([x, y]) =>
        [...pen.getImageData(Math.round(x * scale), Math.round(y * scale), 1, 1).data].slice(0, 3),
      )
    },
    [shot, points] as const,
  )
}

const near = (colour: number[], wanted: number[], by = 12): boolean =>
  colour.every((value, index) => Math.abs(value - (wanted[index] ?? 0)) <= by)
const black = (colour: number[]): boolean => colour.every((value) => value <= 8)

/** The view the game is shown at: the test API's `view()`, and where the part always seen is on the page. */
async function seenNow(page: Page): Promise<Seen & { always: Box }> {
  const seen = await page.evaluate(() => window['__automata'].view())
  const always = {
    left: seen.canvas.left - seen.view.left * seen.scale,
    top: seen.canvas.top - seen.view.top * seen.scale,
    width: size.width * seen.scale,
    height: size.height * seen.scale,
  }
  return { ...seen, always }
}

/** The four corners of `box`, 3 px in. */
const corners = (box: Box): [number, number][] => [
  [box.left + 3, box.top + 3],
  [box.left + box.width - 4, box.top + 3],
  [box.left + 3, box.top + box.height - 4],
  [box.left + box.width - 4, box.top + box.height - 4],
]

/** A copy of the test game that says how it grows, or that has a pixel-art theme. */
async function served(built: string, change: { grows?: string; pixelArt?: boolean }) {
  const copy = await ownCopy(built)
  changeFile(copy.dir, 'automata.json', (list) => {
    const content = list['content'] as unknown[]
    if (change.pixelArt) content.push({ id: 'theme', kind: 'theme', path: 'config/theme.json' })
    return { ...list, ...(change.grows ? { grows: change.grows } : {}) }
  })
  if (change.pixelArt)
    writeFileSync(
      join(copy.dir, 'config/theme.json'),
      JSON.stringify({ format: 1, id: 'theme', kind: 'theme', pixelArt: true }),
    )
  return copy
}

// Case 1 (criterion 6): a phone with a notch, sideways and upright. The page says the notch's room; the HUD, the
// pause button, the controls, a pop-up and the replay's buttons are each whole inside the safe box, and the picture
// still runs to every edge.
const notched = [
  { name: 'sideways', viewport: { width: 780, height: 360 }, insets: { top: 0, right: 47, bottom: 21, left: 47 } },
  { name: 'upright', viewport: { width: 360, height: 780 }, insets: { top: 47, right: 0, bottom: 34, left: 0 } },
  // The tight one: as wide as the game, so the replay's bar meets both notched sides (critic B, I1).
  { name: 'tight', viewport: { width: 640, height: 360 }, insets: { top: 0, right: 40, bottom: 21, left: 40 } },
]
const insideSafeBox =
  (phone: (typeof notched)[number]) =>
  async ({ page, served: game }: { page: Page; served: { built: string } }): Promise<void> => {
    await page.setViewportSize(phone.viewport)
    await notch(page, phone.insets)
    await standInPopup(page)
    await noticeStays(page)
    const copy = await ownCopy(game.built)
    try {
      await open(page, copy.url, '?touch', 'left')
      for (let tries = 0; tries < 20; tries += 1) {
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
      await send(page, 'skip')
      await send(page, 'new-game')
      await screenIs(page, 'play')
      await frames(page, 4)
      const { width, height } = phone.viewport
      const { top, right, bottom, left } = phone.insets
      const safe = { left, top, width: width - left - right, height: height - top - bottom }
      expect(await boxOf(page, '[data-automata=box] canvas')).toEqual({ left: 0, top: 0, width, height })
      await expect(page.locator('.automata-shell .popup')).toHaveCount(1)
      const inPlay = await shown(
        page,
        '.automata-shell .hud .chip, .automata-shell .touch .pad, .automata-shell .popup',
      )
      expect(inPlay.length).toBeGreaterThanOrEqual(4)
      expect(outside(inPlay, safe)).toEqual([])
      // The round played to its win (three stars, as in replay.spec.ts), then its replay.
      await page.evaluate(
        (runs) => window['__automata'].feedRuns(runs),
        [
          [150, [{ down: [], sticks: {} }]],
          [95, [to(300, 160)]],
          [60, [to(420, 250)]],
          [400, [to(520, 90)]],
        ],
      )
      await screenIs(page, 'win')
      await send(page, 'watch-replay')
      await expect(page.locator('.replay-bar')).toBeVisible()
      await frames(page, 4)
      const replaying = await shown(page, '.automata-shell .replay-bar button, .automata-shell .hud .chip')
      expect(replaying.length).toBeGreaterThanOrEqual(3)
      expect(outside(replaying, safe)).toEqual([])
    } finally {
      await copy.close()
    }
  }
test(
  "10c case 1: on a sideways phone with a notch, every HUD chip, the pause button, each touch control, a pop-up and the replay's buttons are whole inside the safe box",
  insideSafeBox(notched[0] as (typeof notched)[number]),
)
test(
  "10c case 1: on an upright phone with a notch, every HUD chip, the pause button, each touch control, a pop-up and the replay's buttons are whole inside the safe box",
  insideSafeBox(notched[1] as (typeof notched)[number]),
)
test(
  "10c case 1: on a 640 by 360 phone with a notch at each side, every HUD chip, the pause button, each touch control, a pop-up and the replay's buttons are whole inside the safe box",
  insideSafeBox(notched[2] as (typeof notched)[number]),
)

/** Each profile's own size, and the same turned. */
type Turn = { name: string; viewport: { width: number; height: number } }
function turns(viewport: { width: number; height: number }): Turn[] {
  const [short, long] = [Math.min(viewport.width, viewport.height), Math.max(viewport.width, viewport.height)]
  return [
    { name: 'sideways', viewport: { width: long, height: short } },
    { name: 'upright', viewport: { width: short, height: long } },
  ]
}

// Case 2 (criterion 7): no bars on any profile, sideways and upright.
const noBars =
  (turn: 0 | 1) =>
  async ({ page, game }: { page: Page; game: string }): Promise<void> => {
    const way = turns(page.viewportSize() ?? { width: 1280, height: 720 })[turn] as Turn
    await page.setViewportSize(way.viewport)
    await play(page, game, '?mark')
    const box = await boxOf(page, '[data-automata=box]')
    const canvas = await boxOf(page, '[data-automata=box] canvas')
    expect(canvas).toEqual(box)
    const seen = await seenNow(page)
    expect(seen.canvas).toEqual(canvas)
    expect(outside([{ name: 'the part always seen', ...seen.always }], box)).toEqual([])
    // The mark at 0, 0 may sit in a corner, where the part always seen meets the box's top left.
    const marked8 = { ...seen.always, width: 8 * seen.scale, height: 8 * seen.scale }
    for (const [index, [x, y]] of corners(box).entries()) {
      // oxlint-disable-next-line no-await-in-loop -- one corner at a time
      const [colour] = (await colours(page, [[x, y]])) as [number[]]
      const inMark = outside([{ name: 'corner', left: x, top: y, width: 0, height: 0 }], marked8).length === 0
      expect(black(colour), `corner ${index} is black: ${String(colour)}`).toBe(false)
      expect(
        near(colour, sky) || near(colour, ground) || (inMark && near(colour, mark, 40)),
        `corner ${index}: ${String(colour)}`,
      ).toBe(true)
    }
    const [marked] = await colours(page, [[seen.always.left + 2 * seen.scale, seen.always.top + 2 * seen.scale]])
    expect(near(marked as number[], mark, 40), `0, 0 is ${String(marked)}`).toBe(true)
  }
test(
  "10c case 2: sideways, the test game fills its box to the pixel, the part always seen is whole, the corners are its sky or ground, and 0, 0 is the part's top left",
  noBars(0),
)
test(
  "10c case 2: upright, the test game fills its box to the pixel, the part always seen is whole, the corners are its sky or ground, and 0, 0 is the part's top left",
  noBars(1),
)

/** The replay's tick, the round's last, and whether it ended on the round's own hash (null before its end). */
type Replay = { tick: number; last: number; same: boolean | null }
const replayNow = (page: Page): Promise<Replay | null> =>
  page.evaluate(() => (window['__automata'] as unknown as { replay(): Replay | null }).replay())

test('10c criterion 5: the recorded round plays back to its own hash on a 640 by 360, a 780 by 360 and a 360 by 640 box', async ({
  page,
  served: game,
}) => {
  test.setTimeout(120_000)
  test.skip(test.info().project.name !== 'computer', 'the rules are read the same on every profile')
  const copy = await ownCopy(game.built)
  try {
    await page.setViewportSize({ width: 640, height: 360 })
    await play(page, copy.url)
    await page.evaluate(
      (runs) => window['__automata'].feedRuns(runs),
      [
        [150, [{ down: [], sticks: {} }]],
        [95, [to(300, 160)]],
        [60, [to(420, 250)]],
        [400, [to(520, 90)]],
      ],
    )
    await screenIs(page, 'win')
    await send(page, 'watch-replay')
    await expect(page.locator('.replay-bar')).toBeVisible()
    const ended: (boolean | null)[] = []
    for (const [index, viewport] of [
      { width: 640, height: 360 },
      { width: 780, height: 360 },
      { width: 360, height: 640 },
    ].entries()) {
      // oxlint-disable-next-line no-await-in-loop -- one box at a time, the same replay
      await page.setViewportSize(viewport)
      // oxlint-disable-next-line no-await-in-loop
      if (index > 0) await page.locator('.replay-bar button.play').click()
      // oxlint-disable-next-line no-await-in-loop
      await expect
        .poll(async () => {
          const now = await replayNow(page)
          return now !== null && now.tick < now.last
        })
        .toBe(true)
      // oxlint-disable-next-line no-await-in-loop
      await expect
        .poll(
          async () => {
            const now = await replayNow(page)
            return now !== null && now.tick === now.last
          },
          { timeout: 30_000 },
        )
        .toBe(true)
      // oxlint-disable-next-line no-await-in-loop
      ended.push((await replayNow(page))?.same ?? null)
    }
    expect(ended).toEqual([true, true, true])
  } finally {
    await copy.close()
  }
})

test('10c case 2: a game that says "grows": "none" keeps its shape to the pixel, and its corners are a soft copy, neither black nor its sharp picture', async ({
  page,
  served: game,
}) => {
  const copy = await served(game.built, { grows: 'none' })
  try {
    // Sideways here is wider than the game's own shape (a long phone), so there is room each side.
    const [sideways, upright] = turns(page.viewportSize() ?? { width: 1280, height: 720 }) as [Turn, Turn]
    const long = {
      ...sideways,
      viewport: { width: sideways.viewport.width, height: Math.round(sideways.viewport.width / 2.2) },
    }
    for (const way of [long, upright]) {
      // oxlint-disable-next-line no-await-in-loop -- one size at a time
      await page.setViewportSize(way.viewport)
      // oxlint-disable-next-line no-await-in-loop
      await play(page, copy.url)
      // oxlint-disable-next-line no-await-in-loop
      const box = await boxOf(page, '[data-automata=box]')
      // oxlint-disable-next-line no-await-in-loop
      const canvas = await boxOf(page, '[data-automata=box] canvas:last-of-type')
      expect(Math.abs(canvas.width / canvas.height - size.width / size.height)).toBeLessThan(2 / canvas.height)
      // oxlint-disable-next-line no-await-in-loop
      const found = await colours(page, corners(box))
      for (const colour of found) {
        expect(black(colour), `${way.name}: a corner is black`).toBe(false)
        expect(near(colour, sky, 2) || near(colour, ground, 2), `${way.name}: a corner is the sharp picture`).toBe(
          false,
        )
      }
    }
  } finally {
    await copy.close()
  }
})

test('10c case 2: a game that grows wider, held upright, has edge fill above and below and none at the sides', async ({
  page,
  served: game,
}) => {
  const copy = await served(game.built, { grows: 'wider' })
  try {
    const own = page.viewportSize() ?? { width: 1280, height: 720 }
    const upright = turns(own)[1] as Turn
    await page.setViewportSize(upright.viewport)
    await play(page, copy.url, '?mark')
    const box = await boxOf(page, '[data-automata=box]')
    const seen = await seenNow(page)
    expect(seen.canvas.left).toBe(box.left)
    expect(seen.canvas.width).toBe(box.width)
    expect(seen.canvas.height).toBeLessThan(box.height)
    const above = [box.left + box.width / 2, box.top + 3] as [number, number]
    const below = [box.left + box.width / 2, box.top + box.height - 4] as [number, number]
    for (const colour of await colours(page, [above, below])) {
      expect(black(colour)).toBe(false)
      expect(near(colour, sky, 2) || near(colour, ground, 2)).toBe(false)
    }
    expect(await page.locator('[data-automata=box] canvas').count()).toBe(2)
  } finally {
    await copy.close()
  }
})

test('10c case 2: with a pixel-art theme the scale is a whole number and the canvas still covers the box', async ({
  page,
  served: game,
}) => {
  const copy = await served(game.built, { pixelArt: true })
  try {
    for (const way of turns(page.viewportSize() ?? { width: 1280, height: 720 })) {
      // oxlint-disable-next-line no-await-in-loop -- one size at a time
      await page.setViewportSize(way.viewport)
      // oxlint-disable-next-line no-await-in-loop
      await play(page, copy.url)
      // oxlint-disable-next-line no-await-in-loop
      const seen = await seenNow(page)
      // oxlint-disable-next-line no-await-in-loop
      const box = await boxOf(page, '[data-automata=box]')
      expect(Number.isInteger(seen.scale) || seen.scale < 1, `${way.name}: scale ${seen.scale}`).toBe(true)
      // Pixel art keeps its pixels on whole steps, so its canvas may start a game pixel early: the box clips it.
      const covers =
        seen.canvas.left <= box.left + 0.5 &&
        seen.canvas.top <= box.top + 0.5 &&
        seen.canvas.left + seen.canvas.width >= box.left + box.width - 0.5 &&
        seen.canvas.top + seen.canvas.height >= box.top + box.height - 0.5
      expect(covers, `${way.name}: the canvas ${JSON.stringify(seen.canvas)} covers the box`).toBe(true)
    }
  } finally {
    await copy.close()
  }
})

/** Each on-screen control's middle, in px from its own bottom corner of `safe` (the stick's left, the buttons' right). */
async function fromCorners(page: Page, safe: Box): Promise<[number, number][]> {
  const pads = await shown(page, '.automata-shell .touch .pad')
  return pads.map((pad, index) => {
    const [x, y] = [pad.left + pad.width / 2, pad.top + pad.height / 2]
    const across = index === 0 ? x - safe.left : safe.left + safe.width - x
    return [Math.round(across * 100) / 100, Math.round((safe.top + safe.height - y) * 100) / 100]
  })
}

// The standard layout adapts the stick and Jump to the screen. A saved arc keeps all seven centres fixed.
async function cornersOnThreeScreens(page: Page, built: string, layout: 'standard' | 'saved') {
  const copy = await withSixButtons(built)
  try {
    const screens = [
      { viewport: { width: 640, height: 360 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } },
      { viewport: { width: 780, height: 360 }, insets: { top: 0, right: 47, bottom: 21, left: 47 } },
      { viewport: { width: 1680, height: 720 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } },
    ]
    const found: [number, number][][] = []
    for (const { viewport, insets } of screens) {
      // A fresh page for each screen, so the notch's room is said only on the phone that has one.
      // oxlint-disable-next-line no-await-in-loop -- one screen at a time
      const one = await page.context().newPage()
      // oxlint-disable-next-line no-await-in-loop
      await one.setViewportSize(viewport)
      // oxlint-disable-next-line no-await-in-loop
      await notch(one, insets)
      // oxlint-disable-next-line no-await-in-loop
      if (layout === 'saved') await keep(one, { touch: firstPlaces(sixButtons) })
      // oxlint-disable-next-line no-await-in-loop
      await play(one, copy.url, '?touch')
      const safe = {
        left: insets.left,
        top: insets.top,
        width: viewport.width - insets.left - insets.right,
        height: viewport.height - insets.top - insets.bottom,
      }
      // oxlint-disable-next-line no-await-in-loop
      found.push(await fromCorners(one, safe))
      // oxlint-disable-next-line no-await-in-loop
      await one.close()
    }
    return found
  } finally {
    await copy.close()
  }
}

test('the standard touch arc clears the notch and uses the wider screen padding on a computer', async ({
  page,
  served: game,
}) => {
  const [phone, notchedPhone, computer] = await cornersOnThreeScreens(page, game.built, 'standard')
  const extras = [
    [154, 62],
    [127, 134],
    [55, 154],
    [202, 134],
    [127, 206],
  ]
  expect(phone).toEqual([[48, 48], [36, 36], ...extras])
  expect(notchedPhone).toEqual(phone)
  expect(computer).toEqual([[66, 66], [44, 44], ...extras])
})

// Case 3 (criterion 10): six buttons on a phone sideways, the same phone with its notch, and a wide computer. Each
// control's middle is the same number of px from its corner of the safe box on all three, to the pixel.
test('10c case 3: the stick and six buttons sit the same px from their corners of the safe box on three screens', async ({
  page,
  served: game,
}) => {
  const found = await cornersOnThreeScreens(page, game.built, 'saved')
  // The arc round the main button (the arc mockup).
  expect(found[0]).toEqual([
    [76, 76],
    [62, 62],
    [154, 62],
    [127, 127],
    [62, 154],
    [202, 120],
    [120, 202],
  ])
  expect(found[1]).toEqual(found[0])
  expect(found[2]).toEqual(found[0])
})

const meets = (a: Box, b: Box): boolean =>
  a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height

// Case 4 (criterion 14): held upright with the touch controls showing, the part always seen sits above the thumbs:
// no control meets it. Sideways the stage keeps the whole safe box, so the part sits in its middle.
test('10c case 4: upright, no touch control meets the part always seen; sideways the part is in the middle of the safe box', async ({
  page,
  served: game,
}) => {
  const copy = await withSixButtons(game.built)
  try {
    const [sideways, upright] = turns(page.viewportSize() ?? { width: 1280, height: 720 }) as [Turn, Turn]
    await page.setViewportSize(upright.viewport)
    await play(page, copy.url, '?touch')
    const always = (await seenNow(page)).always
    const pads = await shown(page, '.automata-shell .touch .pad')
    expect(pads).toHaveLength(7)
    expect(pads.filter((pad) => meets(pad, always)).map((pad) => pad.name)).toEqual([])

    await page.setViewportSize(sideways.viewport)
    await frames(page, 4)
    const box = await boxOf(page, '[data-automata=box]')
    const sideAlways = (await seenNow(page)).always
    expect(Math.abs(sideAlways.top + sideAlways.height / 2 - (box.top + box.height / 2))).toBeLessThanOrEqual(1)
  } finally {
    await copy.close()
  }
})

test('10c case 5: short and long action words fit their rings in English and Spanish with either font', async ({
  page,
  served: game,
}) => {
  const copy = await withSixButtons(game.built)
  try {
    await play(page, copy.url, '?touch')
    const words = [
      { language: 'en', readableFont: false, jump: 'Jump', long: 'Spellcasting' },
      { language: 'es', readableFont: false, jump: 'Saltar', long: 'Lanzamientos' },
      { language: 'en', readableFont: true, jump: 'Jump', long: 'Spellcasting' },
      { language: 'es', readableFont: true, jump: 'Saltar', long: 'Lanzamientos' },
    ]
    for (const look of words) {
      // oxlint-disable-next-line no-await-in-loop -- one look at a time
      const kept = await keptSettings(page)
      // oxlint-disable-next-line no-await-in-loop
      await page.evaluate((all) => localStorage.setItem('automata:test-game:settings', JSON.stringify(all)), {
        ...kept,
        language: look.language,
        readableFont: look.readableFont,
        textSize: 0,
      })
      // oxlint-disable-next-line no-await-in-loop
      await page.reload()
      // oxlint-disable-next-line no-await-in-loop
      await reopened(page)
      // oxlint-disable-next-line no-await-in-loop
      await send(page, 'skip')
      // oxlint-disable-next-line no-await-in-loop
      await send(page, 'new-game')
      // oxlint-disable-next-line no-await-in-loop
      await screenIs(page, 'play')
      for (const label of [look.jump, look.long]) {
        const button = page.getByRole('button', { name: label, exact: true })
        // oxlint-disable-next-line no-await-in-loop
        await expect(button).toHaveText(label)
        // oxlint-disable-next-line no-await-in-loop
        const { ring, word, text } = await button.evaluate((element) => {
          const span = element.querySelector('span')!
          return {
            ring: element.getBoundingClientRect().toJSON(),
            word: span.getBoundingClientRect().toJSON(),
            text: span.textContent.trim(),
          }
        })
        expect(text).toBe(label)
        expect(word.left).toBeGreaterThanOrEqual(ring.left)
        expect(word.right).toBeLessThanOrEqual(ring.right)
        expect(word.height).toBeLessThan(ring.height / 2)
      }
    }
  } finally {
    await copy.close()
  }
})

test('10c edge: a phone turned while the files still load shows the loading screen in the safe box, and the first frame already fills the turned box', async ({
  page,
  served: game,
}) => {
  test.skip(test.info().project.name !== 'small-phone', 'a phone turns; read on the small phone')
  const insets = { top: 47, right: 0, bottom: 34, left: 0 }
  await page.setViewportSize({ width: 360, height: 640 })
  await notch(page, insets)
  const copy = await ownCopy(game.built)
  const { promise: held, resolve: letGo } = Promise.withResolvers<void>()
  await page.route('**/sounds/*', async (route) => {
    await held
    await route.continue()
  })
  try {
    await page.goto(copy.url)
    const bar = page.getByRole('progressbar')
    await expect(bar).toBeVisible()
    const safeTop = await page
      .locator('[data-automata=box]')
      .evaluate((box) => getComputedStyle(box).getPropertyValue('--safe-top').trim())
    expect(safeTop).toBe('47px')
    const shownBar = await boxOf(page, '[role=progressbar]')
    expect(outside([{ ...shownBar, name: 'bar' }], { left: 0, top: 47, width: 360, height: 640 - 47 - 34 })).toEqual([])
    // Turned while the files load: the safe box follows the notch to the side, and the bar stays inside it.
    await page.setViewportSize({ width: 640, height: 360 })
    await frames(page, 2)
    letGo()
    await page.waitForFunction(() => window['__automata']?.ready === true, undefined, { timeout: 20_000 })
    expect(await boxOf(page, '[data-automata=box] canvas')).toEqual({ left: 0, top: 0, width: 640, height: 360 })
  } finally {
    letGo()
    await copy.close()
  }
})

test('10c edge: no setting is written by a turn or a pull of the window', async ({ page, served: game }) => {
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem
    const written: string[] = []
    Object.assign(window, { written })
    Storage.prototype.setItem = function setItem(this: Storage, key: string, value: string) {
      written.push(key)
      set.call(this, key, value)
    }
  })
  await play(page, game.url)
  const before = await page.evaluate(() => (window as unknown as { written: string[] }).written.length)
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 780, height: 360 },
    { width: 1000, height: 700 },
    { width: 640, height: 360 },
  ]) {
    // oxlint-disable-next-line no-await-in-loop -- one size at a time
    await page.setViewportSize(viewport)
    // oxlint-disable-next-line no-await-in-loop
    await frames(page, 3)
  }
  const after = await page.evaluate(() => (window as unknown as { written: string[] }).written.slice(0))
  expect(after.slice(before).filter((key) => key.endsWith(':settings'))).toEqual([])
})

test('10c edge: a stick held while the phone turns is let go once, and the square does not keep walking', async ({
  page,
  served: game,
  browserName,
}) => {
  test.skip(test.info().project.name !== 'small-phone' || browserName !== 'chromium', 'a held finger needs Chromium')
  await page.setViewportSize({ width: 640, height: 360 })
  await play(page, game.url, '?touch')
  await expect(page.locator('button.pad.stick')).toBeVisible()
  const stick = (await page.locator('button.pad.stick').boundingBox()) as {
    x: number
    y: number
    width: number
    height: number
  }
  const centre = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 }
  const at = { x: stick.x + stick.width * 0.95, y: centre.y }
  const cdp = await page.context().newCDPSession(page)
  const x = async (): Promise<number> => (await players(page))[0]?.x ?? 0
  const start = await x()
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [centre] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at] })
  await frames(page, 10)
  expect(await x()).toBeGreaterThan(start)
  await page.setViewportSize({ width: 360, height: 640 })
  await frames(page, 4)
  const turned = await x()
  await frames(page, 10)
  expect(await x()).toBe(turned)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
})
