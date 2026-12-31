import { expect, test } from 'bun:test'
import { captionPosition, freeLane, remaining } from '../../../src/feedback/lanes.ts'
import type { Hud } from '../../../src/formats/screen-schemas.ts'
import { zones } from '../../../src/hud-zones/zones.ts'

test('HUD zones preserve file indices, player filtering and the five legacy slots', () => {
  const common = { where: 'top-left', label: 'stars', shows: 'game.score' } as const
  const legacy = ['top', 'top-right', 'bottom-left', 'bottom', 'bottom-right'] as const
  const hud: Hud = {
    kind: 'hud',
    format: 2,
    id: 'hud',
    items: [
      { ...common, id: 'score', type: 'text' },
      { ...common, id: 'other', type: 'text', player: 1 },
      { id: 'map', type: 'minimap', map: 'town', where: 'bottom' },
      { ...common, id: 'stars', type: 'count', icon: 'star' },
      { id: 'goal', type: 'goal', goals: 'quest', where: 'top' },
      { ...common, id: 'health', type: 'bar' },
      ...legacy.map((where) => ({ ...common, id: where, type: 'text' as const, where })),
      { ...common, id: 'instruction', type: 'text', as: 'words' },
    ],
  }
  const groups = zones(hud, (player) => player === 0)
  expect(groups.stats.map(({ index }) => index)).toEqual([0, 3, 5])
  const replay = zones(hud, (player) => player === 0, true)
  expect(replay.stats.map(({ index }) => index)).toEqual([0, 3, 5, 6])
  expect(replay.slots['top']).toBeUndefined()
  expect(replay.slots['top-right']?.[0]?.index).toBe(7)
  expect(groups.minimap?.index).toBe(2)
  expect(groups.objectives.map(({ index }) => index)).toEqual([4])
  expect(groups.slots['top-left']?.map((entry) => entry.index)).toEqual([11])
  for (const [index, where] of legacy.entries())
    expect(groups.slots[where]?.map((entry) => entry.index)).toEqual([6 + index])
})

test('the caption counts down only with drawn ticks, including after a seek', () => {
  const sign = { at: 90, ticks: 180 }
  expect([90, 135, 135, 180, 269, 270, 271, 100, 0].map((tick) => remaining(sign, tick))).toEqual([
    1,
    0.75,
    0.75,
    0.5,
    1 - 179 / 180,
    0,
    0,
    1 - 10 / 180,
    1,
  ])
  expect(remaining({ at: 0, ticks: 0 }, 0)).toBe(0)
})

test('a player splits the lane and a control can block the last gap', () => {
  const lane = { left: 8, right: 392, top: 6, bottom: 28 }
  const toast = { ...lane, left: 140, right: 260 }
  const player = { left: 164, right: 208, top: 16, bottom: 60 }
  const control = { ...lane, left: 272 }
  expect(freeLane(lane, toast, [], 64)).toEqual({ offset: 0, width: 120 })
  expect(freeLane(lane, toast, [player], 64)).toEqual({ offset: 72, width: 120 })
  expect(freeLane(lane, toast, [control, player], 64)).toEqual({ offset: -100, width: 120 })
  expect(freeLane(lane, toast, [control, { ...player, left: 110 }], 64)).toEqual({ offset: -132, width: 98 })
  expect(freeLane(lane, toast, [control, { ...player, left: 110 }], 120)).toBeUndefined()
})

test('a caption with no space beside the player moves above them without crossing the safe edge or controls', () => {
  const lane = { left: 8, right: 367, top: 136, bottom: 188 }
  const strip = { ...lane, left: 72, right: 303 }
  const player = { left: 163, right: 207, top: 140, bottom: 184 }
  const control = { left: 156, right: 200, top: 44, bottom: 88 }
  const safe = { top: 84, bottom: 196 }
  expect(captionPosition(lane, strip, [], undefined, safe)).toEqual({ x: 0, y: 0 })
  expect(captionPosition(lane, strip, [], player, safe)).toEqual({ x: 0, y: -52 })
  expect(captionPosition(lane, strip, [], player, { ...safe, top: 85 })).toBeUndefined()
  expect(captionPosition(lane, strip, [control], player, safe)).toBeUndefined()
  const near = { ...player, top: 93, bottom: 137 }
  expect(captionPosition(lane, strip, [control], near, safe)).toEqual({ x: 0, y: 5 })
  expect(captionPosition(lane, strip, [control], near, { ...safe, bottom: 192 })).toBeUndefined()
})
