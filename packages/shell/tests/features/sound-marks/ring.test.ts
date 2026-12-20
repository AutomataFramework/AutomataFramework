import { test, expect } from 'bun:test'
import { layouts, type Cue } from '../../../src/features/ring-layout/layout.ts'
import { clear } from '../../../src/features/ring-room/room.ts'
import { heardSounds } from '../../../src/features/heard-sounds/heard.ts'
const stage = {
  bounds: { left: 0, right: 640, top: 0, bottom: 480 },
  controls: [],
  x: 320,
  y: 240,
  size: 30,
  radius: 110,
  measure: () => ({ width: 70, height: 30 }),
  more: (name: string, count: number) => name + ' +' + count,
}
const cue: Cue = {
  id: 'bell',
  angle: 0,
  mark: 'bell',
  name: 'Bell',
  gain: 0.7,
  pan: 0,
  seconds: 1,
  position2D: { x: 10, y: 0 },
  near: false,
}
test('B82: a smaller ring preserves wings and tags', () => {
  const cues = Array.from({ length: 4 }, (_, i) => ({ ...cue, angle: (i * Math.PI) / 2, danger: i === 0 }))
  const { full, small } = layouts(stage, cues)
  expect(full?.marks).toHaveLength(4)
  expect(small?.radius).toBeLessThan(stage.radius)
  for (const [i, mark] of full!.marks.entries()) {
    const shrunk = small!.marks[i]!
    expect(shrunk.wings.map((w) => w.side)).toEqual(mark.wings.map((w) => w.side))
    expect(shrunk.wings.map((w) => w.length)).toEqual(mark.wings.map((w) => w.length))
    expect(shrunk.tag).toBeDefined()
    for (const other of full!.marks.slice(i + 1)) expect(clear(mark.area, other.area, 6)).toBe(true)
  }
  expect(layouts({ ...stage, radius: 76 }, [cue]).small).toBeUndefined()
})
test('B53: renewing the same side extends the mark without speaking twice', () => {
  const hear = heardSounds()
  const said: string[] = []
  const frame = (items: Cue[], now: number) =>
    hear(
      items,
      { x: 0, y: 0 },
      now,
      (key, args) => String(args?.['side'] ?? key),
      (words) => said.push(words),
    )
  frame([cue], 0)
  frame([cue], 900)
  expect(frame([], 1100).cues).toHaveLength(1)
  expect(said).toEqual(['sideRight'])
  expect(frame([], 1900).cues).toHaveLength(0)
})

test('B74: diagonal and ahead marks keep their bearings and both wings', () => {
  for (const [width, height, radius] of [
    [640, 212, 72],
    [1280, 720, 124],
  ] as const) {
    for (const degrees of [17, 45, 73, 135, -90]) {
      const angle = (degrees * Math.PI) / 180
      const { full } = layouts(
        { ...stage, x: width / 2, y: height / 2, radius, bounds: { left: 0, top: 0, right: width, bottom: height } },
        [{ ...cue, angle, facing: 0 }],
      )
      const mark = full.marks[0]!
      expect(Math.atan2(mark.cy - height / 2, mark.cx - width / 2)).toBeCloseTo(angle, 6)
      expect(mark.wings.length).toBe(2)
      expect(full.bar).toBeDefined()
    }
  }
})
test('B75: danger takes the first share of a 30 degree span', () => {
  const { full } = layouts({ ...stage, radius: 124 }, [
    { ...cue, danger: true },
    { ...cue, angle: Math.PI / 6 },
  ])
  expect(full.marks).toHaveLength(2)
  const [danger, normal] = full.marks
  const inner = danger!.wings.find((w) => w.side === 1)!
  expect(inner.length).toBeGreaterThanOrEqual(9)
  expect(inner.length).toBeLessThan(40)
  expect(normal!.wings.length).toBeGreaterThanOrEqual(1)
  for (const wing of normal!.wings)
    expect(wing.ink.every((part) => inner.ink.every((other) => clear(part, other, 6)))).toBe(true)
})

test('B74: a corner keeps the bearing, clears the player and accounts for every sound', () => {
  const angle = (-Math.PI * 3) / 4
  const { full } = layouts(
    { ...stage, x: 18, y: 18 },
    Array.from({ length: 6 }, () => ({ ...cue, angle })),
  )
  const mark = full.marks[0]!
  expect(mark.angle).toBe(angle)
  expect((mark.cx - 18) ** 2 + (mark.cy - 18) ** 2).toBeGreaterThan((48.5 + 15) ** 2)
  expect(mark.name).toBe('Bell +5')
  expect(mark.tag).toBeDefined()
  expect(mark.wings.length).toBeGreaterThanOrEqual(1)
})

test('B74: the ahead bar clears the clock without moving the sound sideways', () => {
  const clock = { left: 275, right: 365, top: 12, bottom: 49 }
  const { full } = layouts({ ...stage, y: 178, radius: 120, controls: [clock] }, [
    { ...cue, angle: -Math.PI / 2, facing: 0 },
  ])
  expect(clear(full.bar!, clock)).toBe(true)
  expect(full.marks[0]!.cx).toBeCloseTo(stage.x)
  expect(full.marks[0]!.area.top).toBeGreaterThan(full.bar!.bottom)
})
