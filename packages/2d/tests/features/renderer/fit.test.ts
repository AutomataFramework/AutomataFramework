import { expect, test } from 'bun:test'
import {
  type Grows,
  type Rectangle,
  type Shown,
  type View,
  fitScale,
  insideView,
  viewOf,
} from '../../../src/renderer/fit.ts'

test('a game scales up to fit the window and keeps its shape', () => {
  expect(fitScale(960, 540, 320, 180, false)).toBe(3)
  expect(fitScale(1000, 540, 320, 180, false)).toBe(3)
  expect(fitScale(1000, 800, 320, 180, false)).toBeCloseTo(3.125, 5)
  expect(fitScale(390, 844, 320, 180, false)).toBeCloseTo(390 / 320, 5)
})

test('pixel art scales by whole numbers only, rounding down', () => {
  expect(fitScale(1000, 800, 320, 180, true)).toBe(3)
  expect(fitScale(390, 844, 320, 180, true)).toBe(1)
  expect(fitScale(1440, 810, 320, 180, true)).toBe(4)
})

test('a window smaller than the game shows all of it, shrunk, and a window of nothing gives 1', () => {
  expect(fitScale(160, 90, 320, 180, false)).toBe(0.5)
  expect(fitScale(160, 90, 320, 180, true)).toBe(0.5)
  expect(fitScale(0, 0, 320, 180, false)).toBe(1)
})

const rectangle = ([left, top, width, height]: number[]): Rectangle => ({
  left: left ?? 0,
  top: top ?? 0,
  width: width ?? 0,
  height: height ?? 0,
})

test('a clear box clips to the view and rounds inward to whole game pixels', () => {
  const box = rectangle([0, 0, 640, 360])
  const shown: Shown = viewOf({ box, keep: box, size: [320, 180], grows: 'both', wholeSteps: false })
  const clear: View = insideView(shown, rectangle([-4, 3, 641, 360]))
  expect(clear).toEqual({ left: 0, top: 2, right: 318, bottom: 180 })
})

const notchScale = 339 / 180
const shortScale = 212 / 180

// The mockup's screens (step 10c), for a 320 by 180 game: name, box, keep (the whole box when left out), grows, pixel
// art, then the scale, the canvas (left, top, width, height) and the view (left, top, right, bottom).
const rows: [string, number[], number[] | undefined, Grows, boolean, number, number[], number[]][] = [
  ['sideways, its own shape', [640, 360], undefined, 'both', false, 2, [0, 0, 640, 360], [0, 0, 320, 180]],
  ['sideways, its own shape, none', [640, 360], undefined, 'none', false, 2, [0, 0, 640, 360], [0, 0, 320, 180]],
  ['upright, both', [360, 640], undefined, 'both', false, 1.125, [0, 0, 360, 640], [0, -195, 320, 375]],
  ['upright, taller', [360, 640], undefined, 'taller', false, 1.125, [0, 0, 360, 640], [0, -195, 320, 375]],
  ['upright, wider', [360, 640], undefined, 'wider', false, 1.125, [0, 218.75, 360, 202.5], [0, 0, 320, 180]],
  ['upright, none', [360, 640], undefined, 'none', false, 1.125, [0, 218.75, 360, 202.5], [0, 0, 320, 180]],
  [
    'notch sideways, both',
    [780, 360],
    [47, 0, 686, 339],
    'both',
    false,
    notchScale,
    [0, 0, 780, 360],
    [-48, 0, 368, 192],
  ],
  [
    'notch sideways, none',
    [780, 360],
    [47, 0, 686, 339],
    'none',
    false,
    notchScale,
    [47 + (686 - 320 * notchScale) / 2, 0, 320 * notchScale, 339],
    [0, 0, 320, 180],
  ],
  ['notch upright, both', [360, 780], [0, 47, 360, 699], 'both', false, 1.125, [0, 0, 360, 780], [0, -263, 320, 431]],
  ['the 212 px box, both', [640, 212], undefined, 'both', false, shortScale, [0, 0, 640, 212], [-112, 0, 432, 180]],
  ['the 212 px box, wider', [640, 212], undefined, 'wider', false, shortScale, [0, 0, 640, 212], [-112, 0, 432, 180]],
  [
    'the 212 px box, taller',
    [640, 212],
    undefined,
    'taller',
    false,
    shortScale,
    [(640 - 320 * shortScale) / 2, 0, 320 * shortScale, 212],
    [0, 0, 320, 180],
  ],
  ['tablet upright, both', [810, 1080], undefined, 'both', false, 810 / 320, [0, 0, 810, 1080], [0, -124, 320, 304]],
  ['computer, both', [1280, 720], undefined, 'both', false, 4, [0, 0, 1280, 720], [0, 0, 320, 180]],
  ['pixel art, a wide box', [780, 360], undefined, 'both', true, 2, [0, 0, 780, 360], [-35, 0, 355, 180]],
  // Pixel art keeps the game's pixels on whole steps from 0, 0: the canvas starts a pixel early and is clipped.
  ['pixel art, an odd middle', [782, 360], undefined, 'both', true, 2, [-1, 0, 784, 360], [-36, 0, 356, 180]],
  ['pixel art, none', [782, 360], undefined, 'none', true, 2, [71, 0, 640, 360], [0, 0, 320, 180]],
]

for (const [name, [boxWidth = 0, boxHeight = 0], keep, grows, wholeSteps, scale, canvas, view] of rows)
  test(`the rule: ${name}`, () => {
    const shown = viewOf({
      box: { width: boxWidth, height: boxHeight },
      keep: rectangle(keep ?? [0, 0, boxWidth, boxHeight]),
      size: [320, 180],
      grows,
      wholeSteps,
    })
    expect(shown.scale).toBeCloseTo(scale, 9)
    const wanted = rectangle(canvas)
    for (const side of ['left', 'top', 'width', 'height'] as const)
      expect(shown.canvas[side]).toBeCloseTo(wanted[side], 6)
    const [left, top, right, bottom] = view
    expect(shown.view).toEqual({ left: left ?? 0, top: top ?? 0, right: right ?? 0, bottom: bottom ?? 0 })
  })

/** A small fixed-seed random number source (mulberry32), so the property case is the same on every run. */
function random(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const growsEach: Grows[] = ['both', 'wider', 'taller', 'none']
const near = 1e-6

test('the rule holds for 500 random boxes and keeps, every way of growing, pixel art or not', () => {
  const next = random(103)
  const between = (low: number, high: number): number => Math.round(low + next() * (high - low))
  for (let round = 0; round < 500; round += 1) {
    const box = { width: between(100, 2000), height: between(100, 2000) }
    const left = between(0, box.width / 4)
    const top = between(0, box.height / 4)
    const keep = {
      left,
      top,
      width: between(box.width / 2, box.width - left),
      height: between(box.height / 2, box.height - top),
    }
    const size: [number, number] = [between(50, 800), between(50, 800)]
    const grows = growsEach[round % 4] ?? 'both'
    const wholeSteps = next() < 0.5
    const shown = viewOf({ box, keep, size, grows, wholeSteps })
    const said = JSON.stringify({ box, keep, size, grows, wholeSteps, shown })
    // One scale both ways: the most at which the game fits in `keep`, whole for pixel art from 1 up.
    expect(shown.scale, said).toBe(fitScale(keep.width, keep.height, size[0], size[1], wholeSteps))
    if (wholeSteps && Math.min(keep.width / size[0], keep.height / size[1]) >= 1)
      expect(Number.isInteger(shown.scale), said).toBe(true)
    const ways = [
      {
        grows: grows === 'both' || grows === 'wider',
        at: shown.canvas.left,
        length: shown.canvas.width,
        box: box.width,
        keepFrom: keep.left,
        keepLength: keep.width,
        size: size[0],
        origin: shown.origin[0],
        from: shown.view.left,
        to: shown.view.right,
      },
      {
        grows: grows === 'both' || grows === 'taller',
        at: shown.canvas.top,
        length: shown.canvas.height,
        box: box.height,
        keepFrom: keep.top,
        keepLength: keep.height,
        size: size[1],
        origin: shown.origin[1],
        from: shown.view.top,
        to: shown.view.bottom,
      },
    ]
    for (const way of ways) {
      const seen = way.size * shown.scale
      // The part always seen is whole inside `keep`.
      expect(way.origin >= way.keepFrom - near && way.origin + seen <= way.keepFrom + way.keepLength + near, said).toBe(
        true,
      )
      // The view holds the part always seen and everything the canvas shows, in whole numbers.
      expect(Number.isInteger(way.from) && Number.isInteger(way.to), said).toBe(true)
      expect(way.from <= 0 && way.to >= way.size, said).toBe(true)
      expect(way.origin + way.from * shown.scale <= way.at + near, said).toBe(true)
      expect(way.origin + way.to * shown.scale >= way.at + way.length - near, said).toBe(true)
      // Along a way that grows the canvas covers the whole box; along one that does not it is the part always seen.
      if (way.grows) expect(way.at <= near && way.at + way.length >= way.box - near, said).toBe(true)
      else expect([way.at, way.length], said).toEqual([way.origin, seen])
    }
  }
})

// Pixel art's whole steps leave room in a box of its own shape (1440 by 810 shows a 320 by 180 game 4 times), which
// a game that grows fills with more world; only a smooth game shows exactly its own size there.
test("a box of the game's own shape gives the same scale as before; a smooth game shows exactly its own size", () => {
  for (const [width, height, size, whole] of [
    [960, 540, [320, 180], false],
    [1440, 810, [320, 180], true],
    [200, 100, [320, 160], true],
    [390, 219.375, [320, 180], false],
  ] as [number, number, [number, number], boolean][]) {
    const keep = rectangle([0, 0, width, height])
    const shown = viewOf({ box: { width, height }, keep, size, grows: 'both', wholeSteps: whole })
    expect(shown.scale).toBe(fitScale(width, height, size[0], size[1], whole))
    if (!whole) expect(shown.view).toEqual({ left: 0, top: 0, right: size[0], bottom: size[1] })
  }
})
