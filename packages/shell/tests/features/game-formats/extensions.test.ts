import { expect, test } from 'bun:test'
import { z } from 'zod'
import { shellKinds, shellKindsWith } from '../../../src/kinds.ts'
import { hudSchemaWith } from '../../../src/features/formats/formats.ts'
import { selectSchemaWith } from '../../../src/features/game-formats/formats.ts'

test('E23 · extensions add only the handed-in types and preserve chip rules', () => {
  expect(shellKindsWith([])).toEqual(shellKinds)
  const route = z.strictObject({ type: z.literal('route'), length: z.number() })
  const hud = { format: 1, id: 'hud', kind: 'hud', items: [{ type: 'route', length: 2 }] }
  const select = { format: 1, id: 'guide', kind: 'select', tabs: hud.items }
  expect(hudSchemaWith({}).safeParse(hud).success).toBe(false)
  const kinds = shellKindsWith([{ name: 'atlas', hudItems: { route }, tabs: { route } }])
  expect(kinds.hud?.parse(hud)).toEqual(hud)
  expect(kinds.select?.parse(select)).toEqual(select)
  expect(selectSchemaWith({ route }).safeParse({ ...select, tabs: [] }).success).toBe(false)
  const bad = { type: 'bar', label: 'health', shows: 'game.hp', where: 'top', icon: 'star' }
  expect(hudSchemaWith({ route }).safeParse({ ...hud, items: [bad] }).success).toBe(false)
})
