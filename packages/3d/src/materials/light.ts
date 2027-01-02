import { clamp, field, sceneFields, normalize3D, type ContentPath, type ContentProblem } from '@automataframework/core'
import { z } from 'zod'
import { channels, checkSwatch, temperature, type LinearColour } from './colour.ts'

const [point, spot, area, sunlight] = sceneFields.lightSchema.options
const strength = field(z.number().min(0).max(1), { label: 'Strength', unit: 'share' })
const row = z.array(strength).min(1).max(256)
const mask = z
  .array(row)
  .min(1)
  .max(256)
  .refine((lines) => lines.every((line) => line.length === lines[0]!.length), 'Cookie rows must have equal widths.')

/** Validates scene lights, including optional grayscale pictures on spots. */
export const lightSchema = z.union([
  point,
  spot.extend({
    profile: field(row.optional(), { label: 'Strength from axis to outer angle', unit: 'share' }),
    cookie: field(mask.optional(), { label: 'Projected mask', unit: 'share' }),
  }),
  area,
  sunlight,
  area.omit({ size: true }).extend(area.shape.size.shape),
])

type LightValue<Value> = Value extends object
  ? Omit<Value, 'id' | 'linearColour'> & { readonly id: string; linearColour?: LinearColour | undefined }
  : never
/** Describes a light source accepted by the renderer. */
export type Light = LightValue<z.infer<typeof lightSchema>>

export function lightProblems(file: string, path: ContentPath, light: Light): ContentProblem[] {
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

export function lightColour(light: Light, look: 'vintage' | 'modern'): LinearColour {
  if (look === 'modern' && light.type === 'sun' && light.kelvin !== undefined) {
    const [red, green, blue] = temperature(light.kelvin)
    return [channel(red), channel(green), channel(blue)]
  }
  return light.linearColour ?? channels(light.colour)
}
export function physicalSun(sun: Extract<Light, { type: 'sun' }>) {
  const direction = normalize3D(sun.direction3D)
  return {
    ...direction,
    colour: [...lightColour(sun, 'modern')],
    ambient: clamp(sun.ambient ?? sun.lux / 95000),
    power: Math.max(0, sun.lux) / 100000,
  }
}
