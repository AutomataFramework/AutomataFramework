import { retroLightLength, retroLightRows } from '../../shaders/retro/light/layout.ts'
import { floatsPerRow, contactStride } from '../../shaders/shared/layout.ts'
import { normalize3D, type Vector3D } from '@automataframework/core'
import { type RetroSettings } from '../../look-engine/grid/settings.ts'
import { packLamps, type LookLamp } from '../../light/lamps.ts'
import { retroLamps } from './lights.ts'
import { sunMatrix3D } from '../../render-graph/shadows/matrices.ts'
export { sunMatrix3D } from '../../render-graph/shadows/matrices.ts'
// The first contact pool uses x and y of its second vector. Reserve z for the scene index.
export const environmentFlag = retroLightRows.firstStrength.z

export function lighting3D(
  settings: RetroSettings & { staged?: readonly LookLamp[] },
  focus: Vector3D,
  time = settings.time?.() ?? 0,
  slots: LookLamp[] = [],
  limit = 0,
  pictures?: (lamps: readonly LookLamp[]) => void,
) {
  const { sun, pointLights = [], lessMotion, contactPools = [], atmosphere } = settings
  const data = new Float32Array(retroLightLength * floatsPerRow)
  const lamps = settings.staged ?? retroLamps(pointLights, focus, time, lessMotion)
  pictures?.(lamps)
  slots.length = 0
  for (const lamp of lamps) if (lamp.shadow && slots.length < limit) slots.push(lamp)
  packLamps(lamps, data, (lamp) => lamp.power.retro, slots)
  const direction = normalize3D(sun?.direction3D ?? { x: -0.58, y: 0.76, z: 0.45 })
  data.set(sunMatrix3D(direction, focus, sun?.shadowRadius ?? 8), retroLightRows.sunProjection.x)
  data.set([direction.x, direction.y, direction.z, sun?.strength ?? 0.43], retroLightRows.sunDirectionStrength.x)
  const tint = sun?.colour ?? [1, 0.92, 0.8]
  data.set(
    (atmosphere.daylight ?? [1, 1, 1]).map((value, i) => value * tint[i]!),
    retroLightRows.sunTintAmbient.x,
  )
  data[retroLightRows.sunTintAmbient.w] = atmosphere.ambientStrength ?? 1
  let start = retroLightRows.contacts.x
  for (const { position3D, radius, strength, aspect = 1 } of contactPools) {
    if (radius <= 0 || strength <= 0) continue
    data.set([position3D.x, position3D.y, position3D.z, radius, Math.min(1, strength), aspect - 1], start)
    start += contactStride
    if (start === data.length) break
  }
  return data
}

export function atmosphereSun(settings: RetroSettings) {
  const sun = settings.sun ?? settings.atmosphere.sun
  if (sun && 'type' in sun) return { ...sun, direction: sun.direction3D }
  return (
    sun && {
      direction: sun.direction3D,
      linearColour: sun.colour,
      lux: sun.lux ?? sun.strength * 100000,
      ambient: settings.atmosphere.ambientStrength,
    }
  )
}
