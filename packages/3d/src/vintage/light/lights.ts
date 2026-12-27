import { lookLamps, type LookLamp } from '../../light/lamps.ts'
import { vintagePointLimit } from '../../shaders/vintage/light/layout.ts'
import type { Vector3D } from '@automataframework/core'

export function vintageLamps(lights: readonly LookLamp[], focus: Vector3D, time: number, lessMotion = false) {
  const active = lights.filter((light) => light.power.retro > 0 && light.range > 0)
  return lookLamps([], [], { lighting: 'retro', limit: vintagePointLimit, focus, time, lessMotion }, active).lamps
}
