import { clamp, sceneFields, normalize3D, type ContentPath, type ContentProblem } from '@automataframework/core'
import { z } from 'zod'
import { channels, checkSwatch, temperature, type LinearColour3D } from './colour.ts'

export const { lightSchema3D } = sceneFields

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
