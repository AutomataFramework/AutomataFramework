import { expect, test } from 'bun:test'
import { fitAboveBar } from '../../../src/features/fit/fit.ts'

/** A stage that fits as the 2d one does for a game of 640 by 360 that grows both ways, and remembers its last keep. */
function fakeStage() {
  let last = { box: [0, 0], keep: { left: 0, top: 0, width: 0, height: 0 }, scale: 1 }
  return {
    canvas: {} as HTMLElement,
    fit(width: number, height: number, keep = { left: 0, top: 0, width, height }) {
      last = { box: [width, height], keep, scale: Math.min(keep.width / 640, keep.height / 360) }
    },
    view: () => ({
      scale: last.scale,
      canvas: { left: 0, top: 0, width: last.box[0] ?? 0, height: last.box[1] ?? 0 },
      view: { left: 0, top: 0, right: 640, bottom: 360 },
    }),
    last: () => last,
  }
}
/** A game box of `width` by `height`, with a replay bar `bar` px tall, or none. */
function fakeBox(width: number, height: number, bar?: number) {
  const vars: Record<string, string> = {}
  const box = {
    clientWidth: width,
    clientHeight: height,
    querySelector: () => (bar === undefined ? null : { offsetHeight: bar }),
    style: { setProperty: (name: string, value: string) => void (vars[name] = value) },
  }
  return { box: box as unknown as HTMLElement, vars }
}

test("10c: the part always seen is kept in the safe box, and the picture covers the box's whole height", () => {
  const stage = fakeStage()
  const { box } = fakeBox(780, 360)
  fitAboveBar(box, stage, { left: 47, top: 0, width: 686, height: 339 })
  expect(stage.last()).toEqual({
    box: [780, 360],
    keep: { left: 47, top: 0, width: 686, height: 339 },
    scale: 339 / 360,
  })
})

test('10c, criterion 14: upright with the thumbs, the part sits above them when it fits at the same scale', () => {
  const stage = fakeStage()
  const { box } = fakeBox(360, 640)
  fitAboveBar(box, stage, { left: 0, top: 0, width: 360, height: 640 }, 276)
  expect(stage.last().keep).toEqual({ left: 0, top: 0, width: 360, height: 364 })
  expect(stage.last().scale).toBe(360 / 640)
})

test('10c, criterion 14: where the thumbs would make it smaller, the part keeps the whole safe box', () => {
  const stage = fakeStage()
  const { box } = fakeBox(640, 400)
  fitAboveBar(box, stage, { left: 0, top: 0, width: 640, height: 400 }, 120)
  expect(stage.last().keep.height).toBe(400)
})

test("10c, criterion 8: with a replay's bar the picture ends above it, the bar above the safe box's bottom", () => {
  const stage = fakeStage()
  const { box, vars } = fakeBox(780, 360, 44)
  fitAboveBar(box, stage, { left: 47, top: 0, width: 686, height: 339 })
  expect(stage.last().box).toEqual([780, 339 - 44 - 16])
  expect(vars['--replay-top']).toBe(`${339 - 44 - 16 + 8}px`)
})

test('G46: switching between touch and keys leaves a portrait replay in the same room', () => {
  const stage = fakeStage()
  const { box, vars } = fakeBox(360, 640, 104)
  const safe = { left: 0, top: 0, width: 360, height: 640 }
  fitAboveBar(box, stage, safe, 276)
  const touch = stage.last()
  fitAboveBar(box, stage, safe)
  expect(stage.last()).toEqual(touch)
  expect(vars['--replay-height']).toBe('520px')
})
