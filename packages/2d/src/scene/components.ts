import { sceneFields, schemaFromJson, type ContentKind } from '@automataframework/core'
import { idShape, note, position2D, record, list } from './schema.ts'
import type { Scene2D } from '../objects/types.ts'
import { resolve } from '../objects/resolve.ts'

const degrees = { type: 'number', ...note({ label: 'Rotation', unit: 'degree', control: 'angle' }) }
const fields = schemaFromJson(
  record(
    {
      position2D,
      rotation: degrees,
      scale: { type: 'number', ...note({ label: 'Scale', unitless: 'Multiplier of the original size' }) },
      plane: { ...idShape, ...note({ label: 'Plane' }) },
      visible: { type: 'boolean', ...note({ label: 'Visible' }) },
      tags: list({ type: 'string', ...note({ label: 'Tag' }) }),
    },
    [],
  ),
)
const colour = { type: 'string', minLength: 1, ...note({ label: 'Colour', control: 'colour' }) }
const pixels = (label: string) => ({ type: 'number', exclusiveMinimum: 0, ...note({ label, unit: 'pixel' }) })
const shape = (kind: string) => ({ const: kind, ...note({ label: 'Shape' }) })
const size2D = schemaFromJson(record({ x: pixels('Width'), y: pixels('Height') })).optional()
export const builtins = {
  sprite2D: sceneFields.sprite.extend({
    rotation: schemaFromJson<number>({
      type: 'number',
      ...note({ label: 'Sprite rotation', unitless: 'Radians, as in drawSprite2D' }),
    }).optional(),
  }),
  shape2D: schemaFromJson({
    anyOf: [
      record({ kind: shape('rect'), width: pixels('Width'), height: pixels('Height'), colour }, [
        'kind',
        'width',
        'height',
      ]),
      record({ kind: shape('circle'), radius: pixels('Radius'), colour }, ['kind', 'radius']),
    ],
  }),
  label2D: schemaFromJson(
    record(
      {
        text: { type: 'string', ...note({ label: 'Text' }) },
        size: pixels('Size'),
        colour,
        align: { enum: ['left', 'center', 'right'], ...note({ label: 'Alignment' }) },
      },
      ['text'],
    ),
  ),
  clip2D: schemaFromJson(
    record({ clip: { ...idShape, ...note({ label: 'Clip', reference: 'clip2D', control: 'reference' }) } }),
  ),
  area2D: sceneFields.areaWithSize(size2D),
  light3D: sceneFields.lightSchema3D,
}

type Components = Record<string, ContentKind['schema']>

export function withObjects(file: ContentKind<Scene2D>['schema'], components: Components) {
  return sceneFields.withObjects(file, fields, components)
}

export function checkObjects(scene: Scene2D, components: Components) {
  const planes = new Set(scene.planes?.map((plane) => plane.id))
  function check(objects: typeof scene.objects) {
    for (const object of resolve(scene, {}, objects)) {
      if (object.plane && !planes.has(object.plane)) throw Error('Unknown plane "' + object.plane + '".')
      if (!object.id.includes('/')) continue
      for (const [name, value] of Object.entries(object.components ?? {})) {
        const schema = components[name]!
        if (!schema.safeParse(value).success) throw Error('Invalid "' + name + '" override on "' + object.id + '".')
      }
    }
  }
  check(scene.objects)
  for (const group of Object.values(scene.prefabs ?? {})) check(group.objects)
}
