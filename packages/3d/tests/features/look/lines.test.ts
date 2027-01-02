import { expect, test } from 'bun:test'
import { lineClock, mostLines, renderLines } from '../../../src/appearance/lines.ts'
import { passes, qualityPresets } from '../../../src/appearance/passes.ts'
import { lookPresets, lookSettings } from '../../../src/look/appearance-settings.ts'
import { passNotes3D } from '../../../src/look/notes.ts'

const look = { gridLines: 360 }
const lineDistance = { near: 2, far: 10, farScale: 0.5 }
const settings = { lineScale: 1, lineDistance }

test('renderLines holds a pair, limits travel in either direction and clamps a shrink immediately', () => {
  for (const [distance, height, lines, elapsed, expected] of [
    [2, 720, 0, 0, 360],
    [6, 720, 0, 0, 270],
    [10, 720, 0, 0, 180],
    [2, 720, 360, 100, 360],
    [2.25, 720, 360, 100, 360],
    [2, 720, 358, 25, 360],
    [10, 720, 360, 24, 360],
    [10, 720, 360, 25, 358],
    [10, 720, 360, 100, 352],
    [2, 720, 180, 100, 188],
    [10, 720, 360, 150, 348],
    [2, 241, 360, 0, 240],
    [10, 101, 180, 1, 100],
  ] as const) {
    const explicit = { lineScale: 1, lineDistance: { ...lineDistance, step: 2, maxRate: 2 } }
    for (const scale of [settings, explicit])
      expect(renderLines(look, scale, distance, height, { lines, milliseconds: 50 }, 50 + elapsed)).toBe(expected)
  }
})

test('eight-line grids snap on cuts, fit the output and accumulate slower rates across frames', () => {
  const instant = { lineScale: 1, lineDistance: { ...lineDistance, step: 8, maxRate: 0 } }
  let previous = { lines: 360, milliseconds: 0 }
  expect(mostLines(look, instant, 359)).toBe(352)
  expect(mostLines(look, instant, 7)).toBe(0)
  expect(renderLines(look, instant, 10, 720, previous, 0)).toBe(184)
  expect(renderLines(look, instant, 2, 201, previous, 0)).toBe(200)
  expect(renderLines(look, instant, 2, 7, previous, 0)).toBe(0)
  const smooth = { lineScale: 1, lineDistance: { ...lineDistance, step: 8, maxRate: 2 } }
  for (let time = 10; time <= 200; time += 10) {
    const lines = renderLines(look, smooth, 10, 720, previous, time)
    expect(lines).toBe(360 - 8 * Math.floor(time / 100))
    previous = lineClock(smooth, previous, lines, time)
  }
  expect(renderLines(look, smooth, 2, 720, previous, 300)).toBe(352)
  expect(passes.parse({ low: instant }).low).toMatchObject(instant)
})

test('the allocation covers both ends, rounds to even rows and never exceeds the device', () => {
  const high = { lineScale: 2, lineDistance: { ...lineDistance, farScale: 2 } }
  expect(mostLines(look, high, 1170)).toBe(1170)
  expect(mostLines(look, high, 2000)).toBe(1440)
  expect(mostLines(look, settings, 720)).toBe(360)
  expect(mostLines({ gridLines: 361 }, settings, 720)).toBe(362)
  expect(mostLines(look, { lineScale: 0.001 }, 720)).toBe(2)
  expect(mostLines({ gridLines: 0 }, high, 720)).toBe(0)
  expect(renderLines({}, settings, 4, 720, { lines: 360, milliseconds: 0 }, 25)).toBe(0)
})

test('invalid steps use pairs for allocation, rendering and time carried between frames', () => {
  const previous = { lines: 360, milliseconds: 0 }
  for (const step of [0, -1, 0.5, NaN, Infinity, -Infinity]) {
    const scale = { lineScale: 1, lineDistance: { ...lineDistance, step, maxRate: 1 } }
    expect(mostLines(look, scale, 359)).toBe(358)
    expect(renderLines(look, scale, 10, 720, previous, 25)).toBe(360)
    const held = lineClock(scale, previous, 360, 25)
    expect(held.milliseconds).toBe(0)
    expect(renderLines(look, scale, 10, 720, held, 50)).toBe(358)
  }
})

test('invalid rates use two lines per tick, including the wait for a whole step', () => {
  const previous = { lines: 360, milliseconds: 0 }
  for (const maxRate of [-1, NaN, Infinity, -Infinity]) {
    const scale = { lineScale: 1, lineDistance: { ...lineDistance, step: 4, maxRate } }
    expect(renderLines(look, scale, 10, 720, previous, 24)).toBe(360)
    const held = lineClock(scale, previous, 360, 25)
    expect(held.milliseconds).toBe(0)
    expect(renderLines(look, scale, 10, 720, held, 50)).toBe(356)
  }
})

test('non-finite distances use the near scale and unusable grids disable scaling', () => {
  const first = { lines: 0, milliseconds: 0 }
  for (const value of [NaN, Infinity, -Infinity]) {
    expect(renderLines(look, settings, value, 720, first, 0)).toBe(360)
    expect(mostLines(look, settings, value)).toBe(0)
    expect(renderLines(look, settings, 10, value, first, 0)).toBe(0)
    expect(mostLines({ gridLines: value }, settings, 720)).toBe(0)
    expect(renderLines({ gridLines: value }, settings, 10, 720, first, 0)).toBe(0)
  }
})

test('a bad sample cannot poison the clock and a backward sample restarts the tick', () => {
  const previous = { lines: 360, milliseconds: 100 }
  for (const time of [NaN, Infinity, -Infinity]) {
    expect(renderLines(look, settings, 10, 720, previous, time)).toBe(360)
    expect(lineClock(settings, previous, 360, time)).toEqual(previous)
  }
  expect(renderLines(look, settings, 10, 720, previous, 63)).toBe(360)
  const rewound = lineClock(settings, previous, 360, 63)
  expect(rewound).toEqual({ lines: 360, milliseconds: 63 })
  expect(renderLines(look, settings, 10, 720, rewound, 87)).toBe(360)
  expect(renderLines(look, settings, 10, 720, rewound, 88)).toBe(358)
})

test('first and reset frames choose the target without waiting for a tick', () => {
  const invalid = { lines: 0, milliseconds: NaN }
  expect(lineClock(settings, invalid, 180, NaN)).toEqual({ lines: 180, milliseconds: 0 })
  expect(lineClock(settings, invalid, 180, 17)).toEqual({ lines: 180, milliseconds: 17 })
  const first = { lines: 0, milliseconds: 17 }
  expect(renderLines(look, settings, 10, 720, first, 17)).toBe(180)
  const previous = lineClock(settings, first, 180, 17)
  expect(previous).toEqual({ lines: 180, milliseconds: 17 })
  const reset = lineClock(settings, previous, 0, 42)
  expect(reset).toEqual({ lines: 0, milliseconds: 42 })
  expect(renderLines(look, settings, 2, 720, reset, 42)).toBe(360)
})

test('the schema bounds both scales, orders the distances and defaults every tier to one', () => {
  for (const level of Object.values(passes.parse({}))) expect(level.lineScale).toBe(1)
  for (const low of [
    { lineDistance: { ...lineDistance, step: 0 } },
    { lineDistance: { ...lineDistance, step: 1.5 } },
    { lineDistance: { ...lineDistance, maxRate: -1 } },
    { lineScale: 2.01 },
    { lineScale: 0 },
    { lineDistance: { ...lineDistance, farScale: 2.01 } },
    { lineDistance: { ...lineDistance, farScale: 0 } },
    { lineDistance: { ...lineDistance, far: 2 } },
    { lineDistance: { ...lineDistance, far: 1 } },
  ])
    expect(passes.safeParse({ low }).success).toBe(false)
  expect(passes.parse({ low: settings }).low).toMatchObject(settings)
})

test('a grade edit preserves the serialized pass settings for every quality tier', () => {
  const defaults = passes.parse({})
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const)
    expect(Object.keys(qualityPresets[tier])).toEqual(Object.keys(defaults[tier]))

  const edited = lookSettings(lookPresets.modern, {
    filters: [{ id: 'grade', name: 'grade', settings: { sharpness: 0.5 }, on: true }],
  })
  expect(JSON.stringify(lookPresets.modern.passes)).toBe(JSON.stringify(edited.passes))
})

test('only a grid reads the two line settings', () => {
  const preset = lookPresets.vintage
  const level = { ...preset.passes.low, ...settings }
  for (const gridLines of [0, 360]) {
    const { unread } = passNotes3D({ ...preset, gridLines }, level)
    expect(unread.filter((key) => key.startsWith('line'))).toEqual(gridLines ? [] : ['lineScale', 'lineDistance'])
  }
})
