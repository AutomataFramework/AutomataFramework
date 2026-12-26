import { expect, test } from 'bun:test'
import { z } from 'zod'
import { type FieldAction, type FieldMeta, field, fieldActionOps, applyOp, invertOp } from '../../../src/index.ts'
import { fieldKey, fieldMetaSchema, fieldOf } from '../../../src/fields/field.ts'

const fit: FieldAction = {
  id: 'fit',
  label: 'Fit the collider',
  help: 'Measures the picture again.',
  tool: 'automata_fit_collider',
  params: { margin: 2 },
}
const reset: FieldAction = {
  id: 'reset',
  label: 'Reset to the preset',
  set: [{ path: ['angle'], to: 35 }, { path: ['points', { id: 'first' }, 0] }],
}
const angle: FieldMeta = {
  label: 'Angle',
  help: 'How far it looks down.',
  unit: 'degree',
  step: 1,
  min: -45,
  max: 45,
  group: 'View',
  control: 'angle',
  actions: [fit, reset],
}

test('a note survives the trip through JSON Schema, also below a default, inside an object and with buttons', () => {
  const schema = z.strictObject({
    angle: field(z.number().min(-89).max(89).default(35), angle),
    view: z.strictObject({ sky: field(z.string(), { label: 'Sky', control: 'colour' }) }).optional(),
  })
  const written = JSON.parse(JSON.stringify(z.toJSONSchema(schema, { io: 'input' })))
  expect(written.properties.angle).toEqual({
    type: 'number',
    minimum: -89,
    maximum: 89,
    default: 35,
    [fieldKey]: angle,
  })
  const again = z.fromJSONSchema(written) as unknown as typeof schema
  expect(fieldOf(again.shape.angle)).toEqual(angle)
  expect(again.parse({})).toEqual({ angle: 35 })
  expect(z.toJSONSchema(again, { io: 'input' }).properties).toEqual(written.properties)
})

test('a note is found inside every wrapper that is put around a field later', () => {
  const noted = field(z.number(), angle)
  for (const wrapped of [
    noted,
    noted.optional(),
    noted.default(1),
    noted.prefault(1),
    noted.nullable(),
    noted.readonly(),
    noted.pipe(z.number()),
    noted.nullable().default(null).optional(),
  ])
    expect(fieldOf(wrapped)).toEqual(angle)
  expect(fieldOf(z.array(noted))).toBeUndefined()
  expect(fieldOf(z.number())).toBeUndefined()
})

const check = (action: object) => fieldMetaSchema.safeParse({ label: 'Angle', actions: [action] }).error?.issues
test('S26 a button has a label and exactly one of a command and values to set', () => {
  expect(check(fit)).toBeUndefined()
  expect(check(reset)).toBeUndefined()
  const one = 'A button needs exactly one of "tool" and "set".'
  expect(check({ id: 'fit', label: 'Fit' })).toMatchObject([{ path: ['actions', 0], message: one }])
  expect(check({ ...fit, set: reset.set })).toMatchObject([{ path: ['actions', 0], message: one }])
  expect(check({ ...fit, label: '' })).toMatchObject([{ path: ['actions', 0, 'label'] }])
  expect(check({ ...fit, params: { run: () => 1 } })?.[0]?.path).toEqual(['actions', 0, 'params', 'run'])
  expect(check({ ...reset, run: 'alert(1)' })).toMatchObject([{ code: 'unrecognized_keys', keys: ['run'] }])
})

test('fieldActionOps plans sibling changes in order without touching the file and tools produce no ops', () => {
  const file = 'content/view.json'
  const files = new Map([[file, { views: [{ id: 'front', angle: 8, note: null }] }]])
  const parent = ['views', { id: 'front' }]
  const path = [...parent, 'angle']
  const action = {
    ...reset,
    set: [{ path: ['angle'], to: 10 }, { path: ['angle'], to: 20 }, { path: ['note'] }, { path: ['fresh'], to: false }],
  }
  const result = fieldActionOps(files, file, path, action)
  expect(result.ok).toBe(true)
  if (!result.ok) return
  expect(result.value.map((op) => ('from' in op ? op.from : undefined))).toEqual([8, 10, null, undefined])
  expect(files.get(file)?.views[0]).toEqual({ id: 'front', angle: 8, note: null })
  let current: Parameters<typeof applyOp>[0] = files
  for (const op of [...result.value, ...result.value.toReversed().map(invertOp)]) {
    const next = applyOp(current, op)
    expect(next.ok).toBe(true)
    if (next.ok) current = next.files
  }
  expect(current).toEqual(files)
  expect(fieldActionOps(files, file, path, fit)).toEqual({ ok: true, value: [] })
  expect(fieldActionOps(files, 'missing.json', path, reset).ok).toBe(false)
})

const limits = (min?: number, max?: number) => fieldMetaSchema.safeParse({ label: 'Angle', min, max }).error?.issues
test('a note refuses limits that leave no value between them', () => {
  expect(limits(2, 1)).toMatchObject([{ path: ['min'], message: '"min" is greater than "max".' }])
  for (const [min, max] of [
    [1, 2],
    [1, 1],
    [1, undefined],
    [undefined, 1],
  ])
    expect(limits(min, max)).toBeUndefined()
})
