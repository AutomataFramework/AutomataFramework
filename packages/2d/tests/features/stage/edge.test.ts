// Step 10c criterion 3: the soft copy of the game's picture behind it, where a way does not grow. A fake canvas: the
// copy's size, its pace, a canvas that cannot be read, and where it is shown.
import { expect, test } from 'bun:test'
import { type FillCanvas, coverOf, edgeFill2D } from '../../../src/features/stage/edge.ts'

type Call = [string, ...unknown[]]

/** A 2D canvas that writes down what is done to it; `reads` is what reading it gives back, or throws. */
function fakeFill(reads: () => Uint8ClampedArray) {
  const calls: Call[] = []
  const context = {
    fillStyle: '',
    drawImage: (...args: unknown[]) => calls.push(['drawImage', ...args.slice(1)]),
    getImageData: (_x: number, _y: number, width: number, height: number) => {
      calls.push(['getImageData', width, height])
      return { data: reads() }
    },
    fillRect: (...args: unknown[]) => calls.push(['fillRect', context.fillStyle, ...args]),
  }
  const fill: FillCanvas = { width: 300, height: 150, getContext: () => context as never }
  return { fill, calls }
}

const source = { width: 640, height: 360 } as never
const lit = () => new Uint8ClampedArray([10, 20, 30, 255, 0, 0, 0, 0])
const clear = () => new Uint8ClampedArray(8)

test("the copy is 64 px wide, of the game picture's own shape", () => {
  const { fill, calls } = fakeFill(lit)
  edgeFill2D(
    fill,
    source,
    () => '#123456',
    () => 0,
  ).copy()
  expect([fill.width, fill.height]).toEqual([64, 36])
  expect(calls[0]).toEqual(['drawImage', 0, 0, 64, 36])
  expect(calls.some(([name]) => name === 'fillRect')).toBe(false)
})

test('it is drawn again at most 4 times a second', () => {
  const { fill, calls } = fakeFill(lit)
  let now = 1000
  const edge = edgeFill2D(
    fill,
    source,
    () => '#123456',
    () => now,
  )
  for (let frame = 0; frame < 60; frame += 1) {
    edge.copy()
    now += 1000 / 60
  }
  expect(calls.filter(([name]) => name === 'drawImage').length).toBe(4)
})

test("a picture that reads back clear, or cannot be read, leaves the game's own background colour, never black", () => {
  for (const reads of [
    clear,
    () => {
      throw new Error('The canvas has been tainted by cross-origin data.')
    },
  ]) {
    const { fill, calls } = fakeFill(reads)
    edgeFill2D(
      fill,
      source,
      () => '#123456',
      () => 0,
    ).copy()
    expect(calls.at(-1)).toEqual(['fillRect', '#123456', 0, 0, 64, 36])
  }
})

test('it covers the box with one scale both ways, a little past each edge so the blur does not fade to black', () => {
  // A 16 by 9 picture in an upright phone's box: as tall as the box and more, wider than it, centred.
  const upright = coverOf({ width: 360, height: 640 }, { width: 640, height: 360 }, 24)
  expect(upright.height).toBeCloseTo(640 + 48, 6)
  expect(upright.width / upright.height).toBeCloseTo(640 / 360, 6)
  expect(upright.left + upright.width / 2).toBeCloseTo(180, 6)
  expect(upright.top).toBeCloseTo(-24, 6)
  const wide = coverOf({ width: 1680, height: 720 }, { width: 480, height: 360 }, 24)
  expect(wide.width).toBeCloseTo(1680 + 48, 6)
  expect(wide.height / wide.width).toBeCloseTo(360 / 480, 6)
  expect(wide.top + wide.height / 2).toBeCloseTo(360, 6)
})
