import {
  type Simulation,
  type Vector3D,
  add3D,
  scale3D,
  clamp,
  sine,
  cosine,
  angleOf,
  arcCosine,
  dot as dotProduct,
  normalize3D,
  hudEvent,
} from '@automataframework/core'
export function pitchedOffset(up: number, ahead: number, pitch: number) {
  return { ahead: ahead * cosine(pitch) - up * sine(pitch), up: up * cosine(pitch) + ahead * sine(pitch) }
}

export function strideWave(phase: number) {
  return { vertical: sine(2 * Math.PI * phase), across: sine(Math.PI * phase) }
}

export function turnToward(from: Vector3D, toward: Vector3D, angle: number) {
  return add3D(scale3D(from, cosine(angle)), scale3D(toward, sine(angle)))
}

const radians = (value: number) => value * 0.017453292519943295
const degrees = (value: number) => value * 57.29577951308232
/**
 * Converts yaw and pitch in degrees to a forward vector.
 * @param yaw - Horizontal turn in degrees.
 * @param pitch - Vertical turn in degrees.
 */
export function forward(yaw: number, pitch = 0): Vector3D {
  const across = cosine(radians(pitch))
  return { x: sine(radians(yaw)) * across, y: sine(radians(pitch)), z: -cosine(radians(yaw)) * across }
}
/** Returns the horizontal heading of a direction in degrees. */
export const yaw = ({ x, z }: Vector3D) => degrees(angleOf(x, -z))
/** Returns the elevation of a direction in degrees. */
export const pitch = ({ x, y, z }: Vector3D) => degrees(angleOf(y, Math.sqrt(x * x + z * z)))
/**
 * Measures the unsigned angle between two vectors in degrees.
 * @param one - First direction.
 * @param two - Second direction.
 */
export function angleBetween(one: Vector3D, two: Vector3D) {
  const dot = dotProduct(normalize3D(one), normalize3D(two))
  return degrees(arcCosine(clamp(dot, -1, 1)))
}
/**
 * Returns the shortest signed turn between headings in degrees.
 * @param from - Starting heading.
 * @param to - Desired heading.
 */
export const shorterTurn = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180
/**
 * Announces a compass turn when yaw changes by more than twenty degrees.
 * @param simulation - Simulation receiving the HUD event.
 * @param camera - Last reported compass heading.
 * @param angle - New yaw in degrees.
 */
export function compassTurned(simulation: Simulation, camera: { compassYaw: number }, angle: number) {
  if (Math.abs(shorterTurn(camera.compassYaw, angle)) <= 20) return
  camera.compassYaw = angle
  hudEvent(simulation, 'compass.turned')
}
