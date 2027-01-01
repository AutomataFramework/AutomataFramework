import { field } from '@automataframework/core'
import { z } from 'zod'
import { linear } from '../../materials/colour.ts'

export const painted = z.strictObject({
  base: field(linear.default([0.16, 0.16, 0.17]), { label: 'Base light', control: 'vector3D', unitless: 'Linear RGB' }),
  shadow: field(linear.default([0.46, 0.54, 0.68]), {
    label: 'Shadow tint',
    control: 'vector3D',
    unitless: 'Linear RGB',
  }),
  lampGain: field(z.number().nonnegative().default(1.6), { label: 'Lamp gain', unitless: 'Light multiplier' }),
  lampFalloff: field(z.number().positive().default(2.5), { label: 'Lamp falloff', unitless: 'Curve exponent' }),
  vertexLamps: field(z.boolean().default(true), { label: 'Sum lamps at vertices' }),
})
export type Painted = z.input<typeof painted>
export const paintDefaults = Object.freeze(painted.parse({}))

export function upgradeLight(value: Record<string, unknown>) {
  const { vertexLight, ...rest } = value
  switch (vertexLight) {
    case 'off':
      return rest
    case 'painted':
      return { ...rest, lighting: 'painted' }
    case 'lamps':
    case 'both':
      return {
        ...rest,
        lighting: vertexLight === 'both' ? 'painted' : 'retro',
        painted: { ...paintDefaults, vertexLamps: true },
      }
    default:
      return value
  }
}
