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
const components = {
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
  group2D: sceneFields.sprite.pick({ shader: true, params: true }).extend({
    opacity: sceneFields.sprite.shape.alpha,
    margin: schemaFromJson({ type: 'number', minimum: 0, ...note({ label: 'Margin', unit: 'pixel' }) }).optional(),
  }),
  backBuffer2D: schemaFromJson(
    record(
      {
        area: record({
          left: { type: 'number', ...note({ label: 'Left', unit: 'pixel' }) },
          top: { type: 'number', ...note({ label: 'Top', unit: 'pixel' }) },
          width: pixels('Width'),
          height: pixels('Height'),
        }),
      },
      [],
    ),
  ),
  occluder2D: schemaFromJson(
    record(
      {
        polygon: {
          ...list(position2D),
          minItems: 3,
          ...note({ label: 'Shadow', control: 'polygon2D', unit: 'pixel' }),
        },
        oneWay: { type: 'boolean', ...note({ label: 'Block from the front only' }) },
      },
      ['polygon'],
    ),
  ),
  area2D: sceneFields.areaWithSize(size2D),
  light3D: sceneFields.lightSchema3D,
}

export function withObjects(file: ContentKind<Scene2D>['schema']) {
  return sceneFields.withObjects(file, fields, components)
}

export function checkObjects(scene: Scene2D) {
  const planes = new Set(scene.planes?.map((plane) => plane.id))
  function check(objects: typeof scene.objects) {
    for (const object of resolve(scene, {}, objects)) {
      if (object.plane && !planes.has(object.plane)) throw Error('Unknown plane "' + object.plane + '".')
      if (!object.id.includes('/')) continue
      for (const [name, value] of Object.entries(object.components ?? {})) {
        const schema = components[name as keyof typeof components]
        if (!schema.safeParse(value).success) throw Error('Invalid "' + name + '" override on "' + object.id + '".')
      }
    }
  }
  check(scene.objects)
  for (const group of Object.values(scene.prefabs ?? {})) check(group.objects)
}
