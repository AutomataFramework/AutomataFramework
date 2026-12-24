import { expect, test } from 'bun:test'
import { z } from 'zod'
import { type FieldAction, type FieldMeta, field } from '../../../src/index.ts'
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
