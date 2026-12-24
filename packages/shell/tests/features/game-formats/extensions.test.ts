import { checkFile, contentValue, type ContentKind } from '@automataframework/core'
import { expect, test } from 'bun:test'
import { z } from 'zod'
import { shellKinds, shellKindsWith } from '../../../src/kinds.ts'
import { hudSchemaWith } from '../../../src/formats/screen-schemas.ts'
import { selectSchemaWith } from '../../../src/formats/game-formats.ts'

test('E23 · extensions add only the handed-in types and preserve chip rules', () => {
  expect(shellKindsWith([])).toEqual(shellKinds)
  const route = z.strictObject({ type: z.literal('route'), length: z.number() })
  const hud = { format: 2, id: 'hud', kind: 'hud', items: [{ id: 'way', type: 'route', length: 2 }] }
  const select = { format: 1, id: 'guide', kind: 'select', tabs: [{ type: 'route', length: 2 }] }
  expect(hudSchemaWith({}).safeParse(hud).success).toBe(false)
  const kinds = shellKindsWith([{ name: 'atlas', hudItems: { route }, tabs: { route } }])
  const hudKind = kinds.hud as ContentKind
  const selectKind = kinds.select as z.ZodType
  expect(contentValue(hudKind, hud)).toEqual(hud)
  const dynamic = { ...hud, items: [{ ...hud.items[0], show: { on: ['change'] } }] }
  expect(contentValue(hudKind, dynamic)).toEqual(dynamic)
  expect(hudKind.schema.safeParse({ ...hud, items: [{ ...hud.items[0], show: {} }] }).success).toBe(false)
  expect(selectKind.parse(select)).toEqual(select)
  expect(selectSchemaWith({ route }).safeParse({ ...select, tabs: [] }).success).toBe(false)
  const bad = { id: 'health', type: 'bar', label: 'health', shows: 'game.hp', where: 'top', icon: 'star' }
  expect(hudSchemaWith({ route }).safeParse({ ...hud, items: [bad] }).success).toBe(false)
})

for (const [item, missing] of [
  [{ type: 'bar', label: 'health', where: 'top' }, 'shows'],
  [{ type: 'route' }, 'length'],
] as const) {
  test(`E23 · a missing ${missing} on a ${item.type} names the item and fix with extensions loaded`, () => {
    const route = z.strictObject({ type: z.literal('route'), length: z.number() })
    const check = hudSchemaWith({ route })
    const entry = { id: 'hud', kind: 'hud', path: 'hud.json' }
    const text = JSON.stringify({ format: 2, id: entry.id, kind: entry.kind, items: [{ id: 'one', ...item }] }, null, 2)
    const result = checkFile(text, entry, { hud: { check, own: false, shape: undefined } })
    expect(result.ok).toBe(false)
    if (!result.ok)
      expect(result.problems).toEqual([
        expect.objectContaining({
          message: `"${missing}" is missing from Thing 1.`,
          fix: `Add "${missing}" to Thing 1.`,
        }),
      ])
  })
}

test('added forms show in the JSON Schema, and one with a built-in name takes its place without its rules', () => {
  const bar = z.strictObject({ type: z.literal('bar'), icon: z.literal('star') })
  const schema = hudSchemaWith({ bar })
  const item = { id: 'health', type: 'bar', icon: 'star', show: { on: ['change'] } }
  expect(schema.parse({ format: 2, id: 'hud', kind: 'hud', items: [item] }).items as unknown[]).toEqual([item])
  const { properties } = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' })
  const { items } = properties!.items as { items: { oneOf: { properties: { type: { const: string } } }[] } }
  expect(items.oneOf.map((form) => form.properties.type.const)).toEqual(['icon', 'text', 'count', 'bar'])
})
