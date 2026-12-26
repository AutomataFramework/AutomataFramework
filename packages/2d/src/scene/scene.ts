import {
  type ContentKind,
  type FilterEntry,
  type Json,
  type DeepReadonly,
  type ResourceUID,
  type Vector2D,
  closestNames,
  kind,
} from '@automataframework/core'

import { fileSchema, list, idShape, note, position2D, record } from './schema.ts'

export type Plane2D = {
  id: string
  parallax: number
  haze: number
  depth?: number
  castsShadow: boolean
  receivesLight: boolean
}

export type Object2D = {
  id: string
  /** In the game's pixels. Left out, the thing stands at 0, 0. */
  position2D?: Vector2D
  plane?: string
  components?: Readonly<Record<string, Json>>
}
export type Scene2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'scene2D'
  planes?: readonly Plane2D[]
  hazeColour?: string
  atmosphere?: string
  filters?: readonly FilterEntry[]
  camera?: string
  tilemaps?: readonly string[]
  objects: readonly Object2D[]
}
/** What a run may change about a thing. Its id stays, because everything finds it by that. */
export type SceneChange2D = Partial<Omit<Object2D, 'id'>>

const plane = record(
  {
    id: idShape,
    parallax: { type: 'number', ...note({ label: 'Parallax', unit: 'share' }) },
    haze: { type: 'number', minimum: 0, maximum: 1, ...note({ label: 'Haze', unit: 'share' }) },
    depth: { type: 'number', ...note({ label: 'Depth', unit: 'metre' }) },
    castsShadow: { type: 'boolean', ...note({ label: 'Casts shadows' }) },
    receivesLight: { type: 'boolean', ...note({ label: 'Receives light' }) },
  },
  ['id', 'parallax', 'haze', 'castsShadow', 'receivesLight'],
)

const schema = fileSchema<Scene2D>(
  'scene2D',
  {
    planes: list(plane),
    atmosphere: { ...idShape, ...note({ label: 'Atmosphere', reference: 'atmosphere3D', control: 'reference' }) },
    filters: list(
      record({
        id: idShape,
        name: { type: 'string', minLength: 1, ...note({ label: 'Filter' }) },
        settings: {
          type: 'object',
          additionalProperties: {},
          ...note({ label: 'Settings', unitless: 'Filter parameters' }),
        },
        on: { type: 'boolean', ...note({ label: 'Enabled' }) },
      }),
    ),
    hazeColour: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', ...note({ label: 'Haze colour', control: 'colour' }) },
    camera: { ...idShape, ...note({ label: 'Camera', reference: 'cameras2D', control: 'reference' }) },
    tilemaps: list({ ...idShape, ...note({ label: 'Map', reference: 'tilemap2D', control: 'reference' }) }),
    objects: list(
      record({ id: idShape, position2D, plane: idShape, components: { type: 'object', additionalProperties: {} } }, [
        'id',
      ]),
    ),
  },
  ['objects'],
).superRefine(({ objects, planes = [], filters = [] }, context) => {
  const steps = new Set<string>()
  for (const [index, { id }] of filters.entries()) {
    if (steps.has(id))
      context.addIssue({
        code: 'custom',
        path: ['filters', index, 'id'],
        message: 'Give each filter step a different id.',
      })
    steps.add(id)
  }
  for (const [key, items] of [
    ['planes', planes],
    ['objects', objects],
  ] as const) {
    const seen = new Set<string>()
    for (const [index, { id }] of items.entries()) {
      if (seen.has(id))
        context.addIssue({
          code: 'custom',
          path: [key, index, 'id'],
          ...(key === 'planes'
            ? { message: 'Give each plane a different id.' }
            : {
                message: `Two things are called "${id}".`,
                params: { sentence: true, fix: 'Give each thing its own id.' },
              }),
        })
      seen.add(id)
    }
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
  const position = objectOf2D(scene, name).position2D
  return position ? { ...position } : { x: 0, y: 0 }
}
