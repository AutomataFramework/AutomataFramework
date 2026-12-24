import { expect, test } from 'bun:test'
import { z } from 'zod'
import { canonicalize, contentHash, contentValue, envelope, kind, writeContent } from '../../../src/index.ts'

const place = z.strictObject({ x: z.number(), y: z.number() })
const change = z.strictObject({ open: z.boolean().optional(), at: place.optional() })
const door = kind({
  name: 'door',
  format: 1,
  path: 'content/{id}.json',
  schema: z.looseObject({
    ...envelope('door', 1, z.string().default('door')),
    name: z.string().optional(),
    open: z.boolean().default(false),
    at: place.default({ x: 0, y: 0 }),
    swing: z.strictObject({ speed: z.number().default(2), stops: z.array(z.number()).default([0, 90]) }).prefault({}),
    parts: z.record(z.string(), z.strictObject({ size: z.number().default(1), material: z.string() })).optional(),
    overrides: z.record(z.string(), change).optional(),
    steps: z
      .array(
        z.discriminatedUnion('type', [
          z.strictObject({ type: z.literal('wait'), ticks: z.number().default(1) }),
          z.strictObject({ type: z.literal('say'), words: z.string(), loud: z.boolean().default(false) }),
        ]),
      )
      .optional(),
    tiles: z.array(z.number()).optional(),
  }),
})
const file = { format: 1, id: 'gate', kind: 'door' } as const
const text = (data: object) => writeContent(door, { ...file, ...data })

test('fields follow the schema, the keys of a record are sorted, and lists keep their order', () => {
  const parts = { top: { material: 'oak', size: 3 }, handle: { size: 2, material: 'iron' } }
  const steps = [{ words: 'hi', type: 'say' }, { type: 'wait' }]
  const written = writeContent(door, { steps, parts, name: 'Gate', kind: 'door', id: 'gate', format: 1 })
  expect(written).toBe(`{
  "format": 1,
  "id": "gate",
  "kind": "door",
  "name": "Gate",
  "parts": {
    "handle": {
      "size": 2,
      "material": "iron"
    },
    "top": {
      "size": 3,
      "material": "oak"
    }
  },
  "steps": [
    {
      "type": "say",
      "words": "hi"
    },
    {
      "type": "wait"
    }
  ]
}
`)
})

test('a value that equals its default is left out, also inside a union, a record and a part that is then empty', () => {
  const filled = contentValue(door, {
    ...file,
    parts: { top: { material: 'oak' } },
    steps: [{ type: 'wait' }, { type: 'say', words: 'hi' }],
  })
  expect(filled).toMatchObject({ open: false, swing: { speed: 2, stops: [0, 90] }, parts: { top: { size: 1 } } })
  expect(canonicalize(door, filled)).toEqual({
    ...file,
    parts: { top: { material: 'oak' } },
    steps: [{ type: 'wait' }, { type: 'say', words: 'hi' }],
  })
  expect(canonicalize(door, { ...file, swing: { speed: 3, stops: [90, 0] } })).toEqual({
    ...file,
    swing: { speed: 3, stops: [90, 0] },
  })
})

test('a default stays where writing it is a choice, and in the lines that say what a file is', () => {
  const overrides = { handle: { open: false, at: { x: 0, y: 0 } } }
  expect(canonicalize(door, { ...file, id: 'door', overrides })).toEqual({ ...file, id: 'door', overrides })
  const named = { parts: { overrides: { material: 'oak', size: 1 } } }
  expect(canonicalize(door, { ...file, ...named })).toEqual({ ...file, parts: { overrides: { material: 'oak' } } })
})

test('numbers take their shortest form, and a list of them stays on one line', () => {
  expect(text({ at: { x: -0, y: 1.5 } })).toContain('"x": 0,\n    "y": 1.5')
  expect(Object.is((canonicalize(door, { ...file, tiles: [-0] }) as { tiles: number[] }).tiles[0], 0)).toBe(true)
  expect(text({ at: { x: -0, y: -0 } })).toBe(text({}))
  expect(text({ tiles: [1e21, 0.1, -0, 1000] })).toContain('\n  "tiles": [1e+21, 0.1, 0, 1000]\n')
  expect(text({ tiles: [] })).toContain('"tiles": []')
})

test('a block of tiles is 32 lines of 32 numbers, so one painted tile is one changed line', () => {
  const tiles = Array.from({ length: 1024 }, (_, index) => index % 7)
  const before = text({ tiles }).split('\n')
  const rows = before.slice(before.indexOf('  "tiles": [') + 1, before.indexOf('  ]'))
  expect(rows.map((row) => row.split(', ').length)).toEqual(Array.from({ length: 32 }, () => 32))
  const after = text({ tiles: tiles.with(100, 99) }).split('\n')
  expect(after.filter((line, index) => line !== before[index])).toHaveLength(1)
})

test('an accent has one form, unless two keys would become one', () => {
  const [single, double] = ['é', 'e\u0301']
  expect(text({ name: double, parts: { [double]: { material: double } } })).toBe(
    text({ name: single, parts: { [single]: { material: single } } }),
  )
  const both = { [single]: { material: 'oak' }, [double]: { material: 'iron' } }
  expect(Object.keys((canonicalize(door, { ...file, parts: both }) as { parts: object }).parts)).toHaveLength(2)
})

test('a field the schema does not know is kept after the others, sorted, and in one form too', () => {
  const extra = { zoom: { b: -0, a: 1 }, colour: 'red' }
  expect(JSON.stringify(canonicalize(door, { ...extra, ...file, name: 'Gate' }))).toBe(
    JSON.stringify({ ...file, name: 'Gate', colour: 'red', zoom: { a: 1, b: 0 } }),
  )
})

test('the hash follows what a value says and not how its file is laid out', () => {
  const plain = { ...file, parts: { top: { material: 'oak' } } }
  const hash = contentHash(door, plain)
  expect(hash).toMatch(/^[0-9a-f]{16}$/)
  expect(contentHash(door, contentValue(door, plain))).toBe(hash)
  expect(contentHash(door, { parts: { top: { size: 1, material: 'oak' } }, kind: 'door', id: 'gate', format: 1 })).toBe(
    hash,
  )
  expect(contentHash(door, { ...plain, open: true })).not.toBe(hash)
})
