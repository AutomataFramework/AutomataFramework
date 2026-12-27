import { schemaFromJson } from '@automataframework/core'
import { idShape, list, note, record } from '../scene/schema.ts'
import type { GroundShadow2D, Light2D, TilemapOccluder2D } from './types.ts'

const length = (label: string) => ({ type: 'number', exclusiveMinimum: 0, ...note({ label, unit: 'pixel' }) })
const angle = (label: string) => ({ type: 'number', ...note({ label, control: 'angle', unit: 'degree' }) })
const share = (label: string) => ({ type: 'number', minimum: 0, maximum: 1, ...note({ label, unit: 'share' }) })
const choice = (label: string, ...values: string[]) => ({ enum: values, ...note({ label, control: 'choice' }) })
const flicker = record(
  {
    amount: { type: 'number', minimum: 0, ...note({ label: 'Amount', unit: 'share' }) },
    speed: { type: 'number', minimum: 0, ...note({ label: 'Speed', unit: 'hertz' }) },
    seed: { type: 'number', ...note({ label: 'Phase', unitless: 'Radians' }) },
  },
  ['amount', 'speed'],
)
const radial = {
  radius: length('Radius'),
  falloff: choice('Falloff', 'smooth', 'linear', 'none'),
  bands: { type: 'integer', minimum: 1, ...note({ label: 'Bands', unit: 'count' }) },
  castsShadow: { type: 'boolean', ...note({ label: 'Cast shadows' }) },
  softness: { type: 'number', minimum: 0, ...note({ label: 'Softness', unit: 'pixel' }) },
  reach: choice('Reach', 'plane', 'scene'),
  height: length('Height'),
}
function source(type: Light2D['type'], fields: object, ...required: string[]) {
  return record(
    {
      type: { const: type, ...note({ label: 'Light type' }) },
      id: idShape,
      colour: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', ...note({ label: 'Colour', control: 'colour' }) },
      intensity: { type: 'number', minimum: 0, ...note({ label: 'Intensity', unitless: 'Light multiplier' }) },
      flicker: { ...flicker, ...note({ label: 'Flicker' }) },
      ...fields,
    },
    ['type', 'id', 'colour', ...required],
  )
}
const direction = angle('Direction')
const light2D = schemaFromJson<Light2D>({
  anyOf: [
    source('ambient', {}),
    source(
      'sun',
      { direction, elevation: { ...angle('Elevation'), exclusiveMinimum: 0, maximum: 90 } },
      'direction',
      'elevation',
    ),
    source('point', radial, 'radius'),
    source(
      'spot',
      {
        ...radial,
        direction,
        innerAngle: { ...angle('Inner angle'), minimum: 0 },
        outerAngle: { ...angle('Outer angle'), exclusiveMinimum: 0, exclusiveMaximum: 360 },
      },
      'radius',
      'direction',
      'innerAngle',
      'outerAngle',
    ),
  ],
}).refine(
  (value) => value.type !== 'spot' || value.innerAngle <= value.outerAngle,
  'Keep the inner angle within the outer angle.',
)

const groundShadow2D = schemaFromJson<GroundShadow2D>(
  record(
    {
      anchor: {
        ...list(share('Coordinate')),
        minItems: 2,
        maxItems: 2,
        ...note({ label: 'Anchor', unit: 'share', control: 'vector2D' }),
      },
      light: { ...idShape, ...note({ label: 'Light' }) },
      facing: choice('Facing', 'light', 'card'),
      flatten: { ...share('Flatten'), exclusiveMinimum: 0 },
      opacity: share('Opacity'),
      cutout: share('Cutout'),
      maximumLength: length('Maximum length'),
      order: { type: 'number', ...note({ label: 'Order', unitless: 'Sprite draw order' }) },
      contact: share('Contact'),
    },
    [],
  ),
)
const tilemapOccluder2D = schemaFromJson<TilemapOccluder2D>(
  record(
    {
      tilemap: { ...idShape, ...note({ label: 'Map', reference: 'tilemap2D', control: 'reference' }) },
      layers: { ...list(idShape), ...note({ label: 'Layers', control: 'list' }) },
      litInside: { type: 'boolean', ...note({ label: 'Lit inside' }) },
    },
    ['tilemap'],
  ),
)

export const components2D = { light2D, groundShadow2D, tilemapOccluder2D }
