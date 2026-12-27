import {
  type Simulation,
  type Vector3D,
  clamp,
  sine,
  cosine,
  angleOf,
  arcCosine,
  dot as dotProduct,
  normalize3D,
  hudEvent,
} from '@automataframework/core'
const radians = (value: number) => value * 0.017453292519943295
const degrees = (value: number) => value * 57.29577951308232
export function forward(yaw: number, pitch = 0): Vector3D {
  const across = cosine(radians(pitch))
  return { x: sine(radians(yaw)) * across, y: sine(radians(pitch)), z: -cosine(radians(yaw)) * across }
}
export const yaw = ({ x, z }: Vector3D) => degrees(angleOf(x, -z))
export const pitch = ({ x, y, z }: Vector3D) => degrees(angleOf(y, Math.sqrt(x * x + z * z)))
export function angleBetween(one: Vector3D, two: Vector3D) {
  const dot = dotProduct(normalize3D(one), normalize3D(two))
  return degrees(arcCosine(clamp(dot, -1, 1)))
}
export const shorterTurn = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180
export function compassTurned(simulation: Simulation, camera: { compassYaw: number }, angle: number) {
  if (Math.abs(shorterTurn(camera.compassYaw, angle)) <= 20) return
  camera.compassYaw = angle
  hudEvent(simulation, 'compass.turned')
}
