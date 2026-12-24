import { clamp, field, normalize3D, recordId, type ContentPath, type ContentProblem } from '@automataframework/core'
import { z } from 'zod'
import { channels, checkSwatch, colourFields, temperature, type LinearColour3D } from './colour.ts'

const positive = z.number().positive()
const strength = field(z.number().nonnegative(), { label: 'Strength', unitless: 'Retro light gain' })
const common = {
  id: recordId,
  ...colourFields,
  shadow: field(z.boolean().optional(), { label: 'Cast shadows' }),
  flicker: z
    .strictObject({
      amount: field(z.number().nonnegative(), { label: 'Amount', unit: 'share' }),
      speed: field(z.number().nonnegative(), { label: 'Speed', unit: 'hertz' }),
      seed: field(z.number().optional(), { label: 'Phase', unitless: 'Radians' }),
    })
    .optional(),
  lamp: field(z.enum(['exterior', 'interior']).optional(), { label: 'Lamp gain' }),
}
const vector = z.strictObject({ x: z.number(), y: z.number(), z: z.number() })
const direction3D = field(vector, { label: 'Direction', control: 'vector3D', unitless: 'Light axis' })
const lamp = {
  ...common,
  position3D: field(vector, { label: 'Position', control: 'vector3D', unit: 'metre' }),
  lumens: field(z.number().nonnegative(), { label: 'Flux', unit: 'lumen' }),
  range: field(positive, { label: 'Range', unit: 'metre' }),
  retro: z.strictObject({ strength, radius: field(positive, { label: 'Radius', unit: 'metre' }) }).optional(),
}
const cosine = z.number().min(-1).max(1)
const type = <Name extends string>(name: Name) => field(z.literal(name), { label: 'Light type' })
export const lightSchema3D = z.discriminatedUnion('type', [
  z.strictObject({ type: type('point'), ...lamp }),
  z.strictObject({
    type: type('spot'),
    ...lamp,
    direction3D,
    cone: z
      .strictObject({
        inner: field(cosine, { label: 'Inner cone', unitless: 'Half-angle cosine' }),
        outer: field(cosine, { label: 'Outer cone', unitless: 'Half-angle cosine' }),
      })
      .refine(({ inner, outer }) => inner >= outer, 'The inner cosine must be at least the outer cosine.'),
  }),
  z.strictObject({
    type: type('area'),
    ...lamp,
    direction3D,
    size: z.strictObject({
      width: field(positive, { label: 'Width', unit: 'metre' }),
      height: field(positive, { label: 'Height', unit: 'metre' }),
    }),
  }),
  z.strictObject({
    type: type('sun'),
    ...common,
    direction3D,
    lux: field(z.number().nonnegative(), { label: 'Illuminance', unit: 'lux' }),
    kelvin: field(positive.optional(), { label: 'Temperature', unit: 'kelvin' }),
    ambient: field(z.number().min(0).max(1).optional(), { label: 'Sky', unit: 'share' }),
    sunKey: field(z.string().min(1).optional(), { label: 'Baked sun key' }),
    shadowRadius: field(positive.optional(), { label: 'Shadow radius', unit: 'metre' }),
    retro: z.strictObject({ strength }).optional(),
  }),
])

type Light<Type extends z.infer<typeof lightSchema3D>> = Type extends unknown
  ? Omit<Type, 'id' | 'linearColour' | 'retro'> & {
      readonly id: string
      linearColour?: LinearColour3D | undefined
      /** @deprecated Preserves approved Vintage lights until M4A.0. */
      retro?: Type['retro']
    }
  : never
export type Light3D = Light<z.infer<typeof lightSchema3D>>

export function lightProblems(file: string, path: ContentPath, light: Light3D): ContentProblem[] {
  const kelvin = light.type === 'sun' ? light.kelvin : undefined
  if (kelvin !== undefined && light.linearColour)
    return [
      {
        file,
        path: [...path, 'kelvin'],
        message: 'A sun cannot have both kelvin and linearColour.',
        fix: 'Keep one exact colour.',
      },
    ]
  return checkSwatch(
    file,
    [...path, 'colour'],
    light.colour,
    kelvin === undefined ? light.linearColour : temperature(kelvin),
  )
}

const channel = (value: number) => Math.pow(clamp(value), 2.2)

export function lightColour(light: Light3D, look: 'vintage' | 'modern'): LinearColour3D {
  if (look === 'modern' && light.type === 'sun' && light.kelvin !== undefined) {
    const [red, green, blue] = temperature(light.kelvin)
    return [channel(red), channel(green), channel(blue)]
  }
  return light.linearColour ?? channels(light.colour)
}
export function physicalSun(sun: Extract<Light3D, { type: 'sun' }>) {
  const direction = normalize3D(sun.direction3D)
  return {
    ...direction,
    colour: [...lightColour(sun, 'modern')],
    ambient: clamp(sun.ambient ?? sun.lux / 95000),
    power: Math.max(0, sun.lux) / 100000,
  }
}
