import { expect, test } from 'bun:test'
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
  expect(groups.minimap?.index).toBe(2)
  expect(groups.objectives.map(({ index }) => index)).toEqual([4])
  expect(groups.slots['top-left']?.map((entry) => entry.index)).toEqual([11])
  for (const [index, where] of legacy.entries())
    expect(groups.slots[where]?.map((entry) => entry.index)).toEqual([6 + index])
})
