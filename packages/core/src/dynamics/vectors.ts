import type { Vector2D } from '../numbers/vector-2d.ts'
import type { Vector3D } from '../numbers/vector-3d.ts'
import { secondOrderStep, stepComponent, type SecondOrderSettings } from './second-order.ts'

/** Tracks position, velocity and the previous target in 2D. */
export type SecondOrderState2D = { value2D: Vector2D; velocity2D: Vector2D; previousTarget2D: Vector2D }

/**
 * Starts a 2D response at rest.
 * @param value2D - Initial position.
 * @example `const velocity2D = secondOrderState2D()`
 */
export function secondOrderState2D(value2D: Vector2D = { x: 0, y: 0 }): SecondOrderState2D {
  return { value2D: { ...value2D }, velocity2D: { x: 0, y: 0 }, previousTarget2D: { ...value2D } }
}

/**
 * Follows a 2D target with one set of coefficients for all axes.
 * @param state - Previous sample.
 * @param target2D - Desired position.
 * @param settings - Frequency, damping and initial response.
 * @param seconds - Elapsed time.
 * @example `stepSecondOrder2D(velocity2D, wanted, starterMovement, secondsFromTicks(1))`
 */
export function stepSecondOrder2D(
  state: SecondOrderState2D,
  target2D: Vector2D,
  settings: SecondOrderSettings,
  seconds: number,
): SecondOrderState2D {
  const { value2D, velocity2D, previousTarget2D } = state
  if (!(seconds > 0) || !Number.isFinite(target2D.x) || !Number.isFinite(target2D.y)) {
    return { value2D: { ...value2D }, velocity2D: { ...velocity2D }, previousTarget2D: { ...previousTarget2D } }
  }
  const step = secondOrderStep(settings, seconds)
  const x = stepComponent(value2D.x, velocity2D.x, previousTarget2D.x, target2D.x, step)
  const y = stepComponent(value2D.y, velocity2D.y, previousTarget2D.y, target2D.y, step)
  return {
    value2D: { x: x.value, y: y.value },
    velocity2D: { x: x.velocity, y: y.velocity },
    previousTarget2D: { ...target2D },
  }
}

/** Tracks position, velocity and the previous target in 3D. */
export type SecondOrderState3D = { value3D: Vector3D; velocity3D: Vector3D; previousTarget3D: Vector3D }

/**
 * Starts a 3D response at rest.
 * @param value3D - Initial position.
 */
export function secondOrderState3D(value3D: Vector3D = { x: 0, y: 0, z: 0 }): SecondOrderState3D {
  return { value3D: { ...value3D }, velocity3D: { x: 0, y: 0, z: 0 }, previousTarget3D: { ...value3D } }
}

/**
 * Follows a 3D target with one set of coefficients for all axes.
 * @param state - Previous sample.
 * @param target3D - Desired position.
 * @param settings - Frequency, damping and initial response.
 * @param seconds - Elapsed time.
 */
export function stepSecondOrder3D(
  state: SecondOrderState3D,
  target3D: Vector3D,
  settings: SecondOrderSettings,
  seconds: number,
): SecondOrderState3D {
  const { value3D, velocity3D, previousTarget3D } = state
  if (!(seconds > 0) || !Number.isFinite(target3D.x) || !Number.isFinite(target3D.y) || !Number.isFinite(target3D.z)) {
    return { value3D: { ...value3D }, velocity3D: { ...velocity3D }, previousTarget3D: { ...previousTarget3D } }
  }
  const step = secondOrderStep(settings, seconds)
  const x = stepComponent(value3D.x, velocity3D.x, previousTarget3D.x, target3D.x, step)
  const y = stepComponent(value3D.y, velocity3D.y, previousTarget3D.y, target3D.y, step)
  const z = stepComponent(value3D.z, velocity3D.z, previousTarget3D.z, target3D.z, step)
  return {
    value3D: { x: x.value, y: y.value, z: z.value },
    velocity3D: { x: x.velocity, y: y.velocity, z: z.velocity },
    previousTarget3D: { ...target3D },
  }
}
