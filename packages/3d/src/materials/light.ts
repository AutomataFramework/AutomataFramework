import { clamp, sceneFields, normalize3D, type ContentPath, type ContentProblem } from '@automataframework/core'
import { z } from 'zod'
import { channels, checkSwatch, temperature, type LinearColour } from './colour.ts'

/** Validates the fields of a scene light. */
export const { lightSchema } = sceneFields

type LightValue<Type extends z.infer<typeof lightSchema>> = Type extends unknown
  ? Omit<Type, 'id' | 'linearColour' | 'retro'> & {
      readonly id: string
      linearColour?: LinearColour | undefined
      /** @deprecated Preserves approved Vintage lights until M4A.0. */
      retro?: Type['retro']
    }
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
