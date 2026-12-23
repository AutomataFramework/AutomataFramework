import { multiplyQuaternions3D, angleOf, clamp, sine, cosine, subtract3D, type Vector3D } from '@automataframework/core'
import { compose3D, transform3D } from '../geometry/matrix.ts'
import { decompose3D } from '../rig/rig.ts'
import { inverse, vector, type Frame } from './pose-intent.ts'
const degree = 0.017453292519943295
export function look(frame: Frame, head: number, neck: number | undefined, target: Vector3D, weight: number) {
  const matrix = frame.world(head)
  const facing = decompose3D(matrix)!.rotation3D
  const offset = subtract3D(target, vector(matrix))
  const { x, y, z } = transform3D(compose3D(offset, inverse(facing)), offset, 0)
  const yaw = clamp(angleOf(x, z), -70 * degree, 70 * degree)
  const pitch = -clamp(angleOf(y, Math.sqrt(x * x + z * z)), -40 * degree, 40 * degree)
  function share(fraction: number) {
    const horizontal = (yaw * fraction) / 2,
      vertical = (pitch * fraction) / 2
    return multiplyQuaternions3D(
      { x: 0, y: sine(horizontal), z: 0, w: cosine(horizontal) },
      { x: sine(vertical), y: 0, z: 0, w: cosine(vertical) },
    )
  }
  if (neck !== undefined) {
    const base = decompose3D(frame.world(neck))!.rotation3D
    frame.turn(neck, multiplyQuaternions3D(base, share(0.4 * weight)), 1)
  }
  // The head inherits the neck turn. Aim in world space so only the remaining 60% is local.
  frame.turn(head, multiplyQuaternions3D(facing, share(weight)), 1)
}
