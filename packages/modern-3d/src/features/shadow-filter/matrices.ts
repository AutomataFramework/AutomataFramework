import { cross3D, dot3D, normalize3D, type Vector3D } from '@automataframework/core'
import type { PointLight3D } from '../material-settings/settings.ts'
export function cascade3D(eye: Vector3D, sun: Vector3D, radius: number, size: number) {
  const right = normalize3D(cross3D(Math.abs(sun.y) > 0.99 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 }, sun))
  const up = cross3D(sun, right)
  const step = (2 * radius) / size
  const centre = (axis: Vector3D) => Math.round(dot3D(axis, eye) / step) * step
  const depth = 4 * radius
  const matrix = new Float32Array(16)
  for (const [i, key] of (['x', 'y', 'z'] as const).entries())
    matrix.set([right[key] / radius, up[key] / radius, -sun[key] / depth], i * 4)
  matrix.set([-centre(right) / radius, -centre(up) / radius, 0.5 + centre(sun) / depth, 1], 12)
  return matrix
}
// Six 90 degree views. The two cyclic axes are the face coordinates in the receiver.
export function pointView3D(light: PointLight3D, face: number) {
  const axis = face >> 1,
    sign = face % 2 ? -1 : 1
  const matrix = new Float32Array(16)
  matrix[((axis + 1) % 3) * 4] = 1
  matrix[((axis + 2) % 3) * 4 + 1] = 1
  matrix[axis * 4 + 2] = matrix[axis * 4 + 3] = sign
  const { x, y, z } = light.position3D
  for (let i = 0; i < 4; i++) matrix[12 + i] = -x * matrix[i]! - y * matrix[i + 4]! - z * matrix[i + 8]!
  matrix[14] = matrix[14]! - 0.03
  return matrix
}
