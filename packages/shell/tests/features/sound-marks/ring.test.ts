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
    expect(shrunk.length).toBe(mark.length)
    expect(shrunk.wings).toEqual(mark.wings)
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
