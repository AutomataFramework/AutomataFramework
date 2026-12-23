export type Vector3D = { x: number; y: number; z: number }
function put(x: number, y: number, z: number, into: Vector3D = { x: 0, y: 0, z: 0 }) {
  into.x = x
  into.y = y
  into.z = z
  return into
}
export const add3D = (one: Vector3D, two: Vector3D, into?: Vector3D) =>
  put(one.x + two.x, one.y + two.y, one.z + two.z, into)
export const subtract3D = (one: Vector3D, two: Vector3D, into?: Vector3D) =>
  put(one.x - two.x, one.y - two.y, one.z - two.z, into)
export const scale3D = ({ x, y, z }: Vector3D, factor: number) => put(x * factor, y * factor, z * factor)
export const dot3D = (one: Vector3D, two: Vector3D) => one.x * two.x + one.y * two.y + one.z * two.z
export const cross3D = (one: Vector3D, two: Vector3D, into?: Vector3D) =>
  put(one.y * two.z - one.z * two.y, one.z * two.x - one.x * two.z, one.x * two.y - one.y * two.x, into)
export const length3D = (vector: Vector3D) => Math.sqrt(dot3D(vector, vector))
export const distance3D = (one: Readonly<Vector3D>, two: Readonly<Vector3D>) =>
  length3D({ x: one.x - two.x, y: one.y - two.y, z: one.z - two.z })
export function normalize3D(vector: Vector3D, into?: Vector3D) {
  const length = length3D(vector) || 1
  return put(vector.x / length, vector.y / length, vector.z / length, into)
}
