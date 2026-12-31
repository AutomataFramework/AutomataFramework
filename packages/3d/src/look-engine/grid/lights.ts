import { lightColour, type Light } from '../../materials/light.ts'
import type { Sun } from './settings.ts'

export function vintageSun(light: Extract<Light, { type: 'sun' }>, lightKey: string): Sun {
  return {
    direction3D: light.direction3D,
    colour: lightColour(light, 'vintage'),
    strength: light.lux / 100000,
    sunKey: light.sunKey ?? lightKey,
    ...(light.shadowRadius !== undefined && { shadowRadius: light.shadowRadius }),
  }
}
