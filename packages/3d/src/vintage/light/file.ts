import { lightColour, type Light3D } from '../../materials/light.ts'
import type { PointLight3D, Sun3D } from '../settings/settings.ts'

/** One unit of retro strength per 1,000 lumens or 100,000 lux. Range is already in metres. */
export function vintageLights(lights: readonly Light3D[], lightKey: string) {
  const pointLights: PointLight3D[] = []
  let sun: Sun3D | undefined
  for (const light of lights) {
    const colour = lightColour(light, 'vintage')
    if (light.type === 'sun') {
      sun = {
        direction3D: light.direction3D,
        colour,
        strength: light.retro?.strength ?? light.lux / 100000,
        sunKey: light.sunKey ?? lightKey,
        ...(light.shadowRadius !== undefined && { shadowRadius: light.shadowRadius }),
      }
      continue
    }
    const { flicker, retro, id, position3D } = light
    pointLights.push({
      id,
      position3D,
      colour,
      strength: retro?.strength ?? light.lumens / 1000,
      radius: retro?.radius ?? light.range,
      ...(light.type === 'spot' && {
        cone: { direction3D: light.direction3D, innerCos: light.cone.inner, outerCos: light.cone.outer },
      }),
      ...(flicker && { flicker: { amplitude: flicker.amount, rate: flicker.speed, seed: flicker.seed ?? 0 } }),
    })
  }
  return { sun, pointLights }
}
