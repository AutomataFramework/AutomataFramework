import { type ContentKind, kind, sceneFields, changeFields, withIds } from '@automataframework/core'
import { fileSchema, list, idShape, note, record } from './schema.ts'
import { checkObjects } from '../objects/resolve.ts'
import { builtins, withObjects } from './components.ts'
import type { Scene2D } from '../objects/types.ts'
export type { Scene2D, Object2D, Plane2D, SceneChange2D } from '../objects/types.ts'
export { placeOf2D } from '../objects/resolve.ts'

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

const file = fileSchema<Scene2D>(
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
    hazeColour: {
      type: 'string',
      pattern: '^#[0-9a-fA-F]{6}$',
      ...note({ label: 'Haze colour', control: 'colour' }),
    },
    camera: { ...idShape, ...note({ label: 'Camera', reference: 'cameras2D', control: 'reference' }) },
    tilemaps: list({ ...idShape, ...note({ label: 'Map', reference: 'tilemap2D', control: 'reference' }) }),
  },
  [],
)

const nameShapes = sceneFields.changeBodies('body2D', changeFields({ shapes: withIds('shape') }))
type Options = { components?: Record<string, ContentKind['schema']> }

/**
 * Builds a scene content kind with built-in and custom components.
 * @param options - Additional scene component definitions.
 */
export function sceneKind2D(options: Options = {}): ContentKind<Scene2D> {
  const components = { ...options.components, ...builtins }
  const schema = withObjects(file, components).superRefine((scene, context) => {
    const { planes = [], filters = [] } = scene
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
    const ids = new Set<string>()
    for (const [index, { id }] of planes.entries()) {
      if (ids.has(id))
        context.addIssue({ code: 'custom', path: ['planes', index, 'id'], message: 'Give each plane a different id.' })
      ids.add(id)
    }

    const groups = [['', scene], ...Object.entries(scene.prefabs ?? {})] as const
    for (const [name, group] of groups) {
      const seen = new Set<string>()
      for (const [index, { id }] of group.objects.entries()) {
        if (seen.has(id)) {
          const prefix = name ? ['prefabs', name] : []
          context.addIssue({
            code: 'custom',
            path: [...prefix, 'objects', index, 'id'],
            message: 'Two things are called "' + id + '".',
            params: { sentence: true, fix: 'Give each thing its own id.' },
          })
          return
        }
        seen.add(id)
      }
    }

    try {
      checkObjects(scene, components)
    } catch (error) {
      context.addIssue({
        code: 'custom',
        path: ['objects'],
        message: (error as Error).message,
        params: { sentence: true, fix: 'Check the scene objects and prefab paths.' },
      })
    }
  })

  return kind<Scene2D>({
    name: 'scene2D',
    format: 1,
    path: 'content',
    schema,
    ...(options.components?.body2D && { fromLegacy: nameShapes }),
    explain(issue) {
      if (issue.code !== 'unrecognized_keys' || issue.path.at(-1) !== 'components') return
      return issue.keys.map((key) => ({
        path: [...issue.path, key],
        message: 'Nothing in this game reads "' + key + '".',
        fix:
          key === 'body2D' || key === 'characterController2D'
            ? 'Add physicsModule2D or remove this component.'
            : 'Remove this component.',
      }))
    },
  })
}
/** The content key for reading a 2D scene and its named objects. */
export const scene2D = sceneKind2D()
