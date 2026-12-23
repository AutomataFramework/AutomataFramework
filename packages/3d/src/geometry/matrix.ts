import { type Quaternion3D, type Vector3D } from '@automataframework/core'
export type Matrix4 = Float32Array<ArrayBuffer>
export type { Quaternion3D } from '@automataframework/core'

export function multiply3D(left: Matrix4, right: Matrix4, into = new Float32Array(16)) {
  const result = into === left || into === right ? new Float32Array(16) : into
  for (let column = 0; column < 16; column += 4) {
    for (let row = 0; row < 4; row++) {
      let sum = 0
      for (let index = 0; index < 4; index++) sum += left[row + index * 4]! * right[column + index]!
      result[column + row] = sum
    }
  }
  if (result !== into) into.set(result)
  return into
}

export function transform3D(matrix: Matrix4, { x, y, z }: Vector3D, w = 1) {
  const component = (row: number) =>
    matrix[row]! * x + matrix[row + 4]! * y + matrix[row + 8]! * z + matrix[row + 12]! * w
  return { x: component(0), y: component(1), z: component(2), w: component(3) }
}

export function compose3D(
  position: Vector3D,
  { x, y, z, w }: Quaternion3D = { x: 0, y: 0, z: 0, w: 1 },
  scale: Vector3D = { x: 1, y: 1, z: 1 },
  into = new Float32Array(16),
) {
  into.set([(1 - 2 * (y * y + z * z)) * scale.x, 2 * (x * y + w * z) * scale.x, 2 * (x * z - w * y) * scale.x, 0])
  into.set([2 * (x * y - w * z) * scale.y, (1 - 2 * (x * x + z * z)) * scale.y, 2 * (y * z + w * x) * scale.y, 0], 4)
  into.set([2 * (x * z + w * y) * scale.z, 2 * (y * z - w * x) * scale.z, (1 - 2 * (x * x + y * y)) * scale.z, 0], 8)
  into.set([position.x, position.y, position.z, 1], 12)
  return into
}

export function lens3D(
  horizontal: number,
  vertical: number,
  offsetX: number,
  offsetY: number,
  near: number,
  far: number,
  signed: boolean,
) {
  const span = far - near
  const slope = (signed ? far + near : far) / span
  const intercept = (-(signed ? 2 : 1) * far * near) / span
  return new Float32Array([horizontal, 0, 0, 0, 0, vertical, 0, 0, -offsetX, -offsetY, -slope, -1, 0, 0, intercept, 0])
}
