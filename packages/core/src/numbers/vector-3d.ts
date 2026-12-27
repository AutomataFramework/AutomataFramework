/** A point or displacement with x, y and z coordinates. */
export type Vector3D = { x: number; y: number; z: number }
function put(x: number, y: number, z: number, into: Vector3D = { x: 0, y: 0, z: 0 }) {
  into.x = x
  into.y = y
  into.z = z
  return into
}
/**
 * Adds two spatial vectors.
 * @param one - First vector.
 * @param two - Second vector.
 * @param into - Optional destination vector.
 */
export const add3D = (one: Vector3D, two: Vector3D, into?: Vector3D) =>
  put(one.x + two.x, one.y + two.y, one.z + two.z, into)
/** Return the displacement from the second point to the first.
 * @param one - End point.
 * @param two - Starting point.
 * @param into - Optional vector to reuse for the result.
 * @example `subtract3D(position3D, previous)`
 */
export const subtract3D = (one: Vector3D, two: Vector3D, into?: Vector3D) =>
  put(one.x - two.x, one.y - two.y, one.z - two.z, into)
/** Multiply every component of a vector by the same number.
 * @param vector - The x, y and z components to scale.
 * @param factor - Multiplier.
 * @example `scale3D(displacement, ticksPerSecond)`
 */
export const scale3D = ({ x, y, z }: Vector3D, factor: number) => put(x * factor, y * factor, z * factor)
/**
 * Computes the scalar product of two spatial vectors.
 * @param one - First vector.
 * @param two - Second vector.
 */
export const dot = (one: Vector3D, two: Vector3D) => one.x * two.x + one.y * two.y + one.z * two.z
/**
 * Computes the cross product of two spatial vectors.
 * @param one - First vector.
 * @param two - Second vector.
 * @param into - Optional destination vector.
 */
export const cross = (one: Vector3D, two: Vector3D, into?: Vector3D) =>
  put(one.y * two.z - one.z * two.y, one.z * two.x - one.x * two.z, one.x * two.y - one.y * two.x, into)
/** Measure a vector's length in three dimensions.
 * @param vector - Vector to measure.
 * @example `length3D(velocity3D)`
 */
export const length3D = (vector: Vector3D) => Math.sqrt(dot(vector, vector))
/** Measure the straight-line distance between two points in space.
 * @param one - Starting point.
 * @param two - End point.
 * @example `distance3D(player.position3D, coin.position3D)`
 */
export const distance3D = (one: Readonly<Vector3D>, two: Readonly<Vector3D>) =>
  length3D({ x: one.x - two.x, y: one.y - two.y, z: one.z - two.z })
/**
 * Returns the unit direction of a nonzero spatial vector.
 * @param vector - Direction to normalise.
 * @param into - Optional destination vector.
 */
export function normalize3D(vector: Vector3D, into?: Vector3D) {
  const length = length3D(vector) || 1
  return put(vector.x / length, vector.y / length, vector.z / length, into)
}
