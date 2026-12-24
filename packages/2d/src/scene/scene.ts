import {
  type ContentKind,
  type DeepReadonly,
  type FieldMeta,
  type ResourceUID,
  type Vector2D,
  closestNames,
  kind,
  schemaFromJson,
} from '@automataframework/core'

export type Object2D = {
  id: string
  /** In the game's pixels. Left out, the thing stands at 0, 0. */
  position2D?: Vector2D
}
export type Scene2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'scene2D'
  objects: readonly Object2D[]
}
/** What a run may change about a thing. Its id stays, because everything finds it by that. */
export type SceneChange2D = Partial<Omit<Object2D, 'id'>>

/** A note for tools, as JSON Schema writes it. */
const note = (meta: FieldMeta) => ({ 'x-automata': meta })
const idShape = { type: 'string', pattern: '^[a-z][a-z0-9-]*$', examples: ['coin'], ...note({ label: 'Id' }) }
const uid = {
  type: 'string',
  pattern: '^uid://[0-9a-f][0-9a-v]{12}$',
  ...note({ label: 'Lasting name', control: 'hidden' }),
}
const pixels = { type: 'number', examples: [260] }
const position2D = {
  type: 'object',
  additionalProperties: false,
  required: ['x', 'y'],
  properties: { x: pixels, y: pixels },
  ...note({ label: 'Position', unit: 'pixel', control: 'vector2D' }),
}
const schema = schemaFromJson<Scene2D>({
  type: 'object',
  additionalProperties: false,
  required: ['format', 'id', 'kind', 'objects'],
  properties: {
    format: { const: 1, ...note({ label: 'Format', control: 'hidden' }) },
    id: idShape,
    uid,
    kind: { const: 'scene2D', ...note({ label: 'Kind', control: 'hidden' }) },
    objects: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id'],
        properties: { id: idShape, position2D },
      },
    },
  },
}).superRefine(({ objects }, context) => {
  const seen = new Set<string>()
  for (const [index, { id }] of objects.entries()) {
    if (seen.has(id))
      context.addIssue({
        code: 'custom',
        path: ['objects', index, 'id'],
        message: `Two things are called "${id}".`,
        params: { sentence: true, fix: 'Give each thing its own id.' },
      })
    seen.add(id)
  }
})

/** A file that says which things a 2D place holds, and where they stand. */
export const scene2D: ContentKind<Scene2D> = kind({ name: 'scene2D', format: 1, path: 'content', schema })

/** The thing with this id. An unknown one is an error that lists the closest ids. */
export function objectOf2D(scene: DeepReadonly<Scene2D>, id: string): DeepReadonly<Object2D> {
  const found = scene.objects.find((object) => object.id === id)
  if (found) return found
  const known = scene.objects.map((object) => object.id)
  throw Error(`The scene "${scene.id}" has nothing called "${id}".` + closestNames(id, known))
}

/** Where a thing stands in the file. An unknown name is an error that lists the closest ones. */
export function placeOf2D(scene: DeepReadonly<Scene2D>, name: string): Vector2D {
  const { x, y } = objectOf2D(scene, name).position2D ?? { x: 0, y: 0 }
  return { x, y }
}
