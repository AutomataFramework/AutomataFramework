import { contentValue } from '@automataframework/core'
import { expect, test } from 'bun:test'
import { type Hud, hudKind, hudSchemaWith } from '../../../src/formats/screen-schemas.ts'
import { chipName } from '../../../src/hud/chip.ts'
import { valuesOf, isChip, readsGame } from '../../../src/hud/read-path.ts'
import { showClocks } from '../../../src/frames/hud/show.ts'
import { z } from 'zod'

test('B71 · wayfinding items leave chip values and spoken names intact', () => {
  const common = { where: 'top', shows: 'game.score', label: 'stars' } as const
  const hud: Hud = {
    format: 2,
    id: 'test',
    kind: 'hud',
    items: [
      { ...common, id: 'text', type: 'text' },
      { id: 'goal', type: 'goal', goals: 'quest', where: 'top' },
      { ...common, id: 'icon', type: 'icon' },
      { ...common, id: 'bar', type: 'bar', of: 10 },
      { id: 'map', type: 'minimap', map: 'town', where: 'top-right', show: { when: ['always'] } },
      { ...common, id: 'count', type: 'count', icon: 'star', of: 5 },
    ],
  }
  const schema = hudSchemaWith({
    goal: z.looseObject({ type: z.literal('goal'), goals: z.string() }),
    minimap: z.looseObject({ type: z.literal('minimap'), map: z.string() }),
  })
  expect(contentValue(hudKind(schema), hud)).toEqual(hud)
  const values = valuesOf(hud.items, { game: { score: 2 } })
  expect(values).toEqual(['2', '', '2', '0.2', '', '2/5'])
  expect(hud.items.map(readsGame)).toEqual([true, false, true, true, false, true])
  expect(isChip({ type: 'another' })).toBe(false)
  expect(
    hud.items.flatMap((item, index) => (isChip(item) ? [chipName(item, values[index]!, (name) => name)] : [])),
  ).toEqual(['stars', 'stars 2', 'stars', 'stars countOf'])
})
test('B46 B48 · standing pieces expire at their own tick deadlines', () => {
  const items = [{ type: 'goal' }, { type: 'minimap' }, { type: 'minimap', show: { when: ['always'] } }]
  for (const name of ['goal.changed', 'hud.peek', 'resume', 'move', 'discover']) {
    const advance = showClocks()
    const at = (tick: number, mode: 0 | 1 = 0) =>
      advance(items, [], tick === 10 ? [{ type: 'hud', name }] : [], tick, mode, 1)
    const goal = Number(!['move', 'discover'].includes(name))
    expect(at(0)).toEqual([0, 0, 1])
    expect(at(10)).toEqual([goal, Number(name !== 'resume'), 1])
    expect(at(189)).toEqual([goal, Number(name !== 'resume'), 1])
    expect(at(190)).toEqual([goal, 0, 1])
    expect(at(249)).toEqual([goal, 0, 1])
    expect(at(250)).toEqual([0, 0, 1])
    expect(at(251, 1)).toEqual([1, 1, 1])
  }
})
