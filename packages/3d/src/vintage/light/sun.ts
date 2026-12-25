import { cross3D, dot3D, normalize3D, type Vector3D } from '@automataframework/core'
import { type VintageSettings3D } from '../settings/settings.ts'
import { packLights3D } from './lights.ts'

export const resolution = 1024
const lightVectors = 134
// The first contact pool uses x and y of its second vector. Reserve z for the scene index.
export const environmentFlag = 103 * 4 + 2

// The same signed clip coordinates drive sampling on both devices.
export function sunMatrix3D(direction: Vector3D, focus: Vector3D, radius: number) {
  const back = normalize3D(direction)
  const up = Math.abs(back.y) > 0.99 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 }
  const right = normalize3D(cross3D(up, back))
  const matrix = new Float32Array(16)
  for (const [row, axis] of [right, cross3D(back, right), back].entries()) {
    const scale = (row === 2 ? -0.5 : 1) / radius
    matrix[row] = axis.x * scale
    matrix[row + 4] = axis.y * scale
    matrix[row + 8] = axis.z * scale
    const offset = -dot3D(axis, focus) * scale
    matrix[row + 12] = Math.round(offset * (resolution / 2)) / (resolution / 2)
  }
  matrix[15] = 1
  return matrix
}

export function lighting3D(settings: VintageSettings3D, focus: Vector3D, time = settings.time?.() ?? 0) {
  const { sun, pointLights = [], lessMotion, contactPools = [], atmosphere } = settings
  const data = new Float32Array(lightVectors * 4)
  data.set(packLights3D(pointLights, focus, time, lessMotion))
  const direction = normalize3D(sun?.direction3D ?? { x: -0.58, y: 0.76, z: 0.45 })
  data.set(sunMatrix3D(direction, focus, sun?.shadowRadius ?? 8), 384)
  data.set([direction.x, direction.y, direction.z, sun?.strength ?? 0.43], 400)
  const tint = sun?.colour ?? [1, 0.92, 0.8]
  data.set(
    (atmosphere.daylight ?? [1, 1, 1]).map((value, i) => value * tint[i]!),
    404,
  )
  data[407] = atmosphere.ambientStrength ?? 1
  let start = 408
  for (const { position3D, radius, strength, aspect = 1 } of contactPools) {
    if (radius <= 0 || strength <= 0) continue
    data.set([position3D.x, position3D.y, position3D.z, radius, Math.min(1, strength), aspect - 1], start)
    start += 8
    if (start === data.length) break
  }
  return data
}
