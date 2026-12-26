import { type FieldMeta, schemaFromJson } from '@automataframework/core'

/** A note for tools, as JSON Schema writes it. */
export const note = (meta: FieldMeta) => ({ 'x-automata': meta })
export const idShape = { type: 'string', pattern: '^[a-z][a-z0-9-]*$', examples: ['coin'], ...note({ label: 'Id' }) }
const uid = {
  type: 'string',
  pattern: '^uid://[0-9a-f][0-9a-v]{12}$',
  ...note({ label: 'Lasting name', control: 'hidden' }),
}
const pixels = { type: 'number', examples: [260] }
export const position2D = {
  type: 'object',
  additionalProperties: false,
  required: ['x', 'y'],
  properties: { x: pixels, y: pixels },
  ...note({ label: 'Position', unit: 'pixel', control: 'vector2D' }),
}

export function record(properties: object, required = Object.keys(properties)) {
  return { type: 'object', additionalProperties: false, properties, required }
}

export function fileSchema<File>(name: string, properties: object, required = Object.keys(properties)) {
  return schemaFromJson<File>(
    record(
      {
        format: { const: 1, ...note({ label: 'Format', control: 'hidden' }) },
        id: idShape,
        uid,
        kind: { const: name, ...note({ label: 'Kind', control: 'hidden' }) },
        ...properties,
      },
      ['format', 'id', 'kind', ...required],
    ),
  )
}

export function list(items: object) {
  return { type: 'array', items }
}
