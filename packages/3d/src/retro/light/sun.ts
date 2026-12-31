import { vintageLightLength, vintageLightRows } from '../../shaders/retro/light/layout.ts'
import { floatsPerRow, contactStride } from '../../shaders/shared/layout.ts'
import { cross, dot, normalize3D, type Vector3D } from '@automataframework/core'
import { type VintageSettings } from '../../look-engine/grid/settings.ts'
import { packLamps, type LookLamp } from '../../light/lamps.ts'
import { vintageLamps } from './lights.ts'

export const resolution = 1024
// The first contact pool uses x and y of its second vector. Reserve z for the scene index.
export const environmentFlag = vintageLightRows.firstStrength.z

// The same signed clip coordinates drive sampling on both devices.
export function sunMatrix3D(direction: Vector3D, focus: Vector3D, radius: number) {
  const back = normalize3D(direction)
  const up = Math.abs(back.y) > 0.99 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 }
  const right = normalize3D(cross(up, back))
  const matrix = new Float32Array(16)
  for (const [row, axis] of [right, cross(back, right), back].entries()) {
    const scale = (row === 2 ? -0.5 : 1) / radius
    matrix[row] = axis.x * scale
    matrix[row + 4] = axis.y * scale
    matrix[row + 8] = axis.z * scale
    const offset = -dot(axis, focus) * scale
    matrix[row + 12] = Math.round(offset * (resolution / 2)) / (resolution / 2)
  }
  matrix[15] = 1
  return matrix
}

export function lighting3D(
  settings: VintageSettings & { staged?: readonly LookLamp[] },
  focus: Vector3D,
  time = settings.time?.() ?? 0,
) {
  const { sun, pointLights = [], lessMotion, contactPools = [], atmosphere } = settings
  const data = new Float32Array(vintageLightLength * floatsPerRow)
  packLamps(settings.staged ?? vintageLamps(pointLights, focus, time, lessMotion), data, (lamp) => lamp.power.retro)
  const direction = normalize3D(sun?.direction3D ?? { x: -0.58, y: 0.76, z: 0.45 })
  data.set(sunMatrix3D(direction, focus, sun?.shadowRadius ?? 8), vintageLightRows.sunProjection.x)
  data.set([direction.x, direction.y, direction.z, sun?.strength ?? 0.43], vintageLightRows.sunDirectionStrength.x)
  const tint = sun?.colour ?? [1, 0.92, 0.8]
  data.set(
    (atmosphere.daylight ?? [1, 1, 1]).map((value, i) => value * tint[i]!),
    vintageLightRows.sunTintAmbient.x,
  )
  data[vintageLightRows.sunTintAmbient.w] = atmosphere.ambientStrength ?? 1
  let start = vintageLightRows.contacts.x
  for (const { position3D, radius, strength, aspect = 1 } of contactPools) {
    if (radius <= 0 || strength <= 0) continue
    data.set([position3D.x, position3D.y, position3D.z, radius, Math.min(1, strength), aspect - 1], start)
    start += contactStride
    if (start === data.length) break
  }
  return data
}
