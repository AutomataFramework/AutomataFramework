import {
  cosine,
  length3D,
  setFlag,
  subtract3D,
  type RuleMemory,
  type Vector3D,
  type WorldAsk3D,
  type WorldQuery3D,
} from '@automataframework/core'

type Sight = Pick<WorldQuery3D, 'sight'>

/**
 * Tests whether a target is within view and unobstructed.
 * @param query - World visibility test.
 * @param eye3D - Observer eye position.
 * @param facing3D - Viewing direction.
 * @param target3D - Target location.
 */
export function sees(
  query: Sight,
  eye3D: Vector3D,
  facing3D: Vector3D,
  target3D: Vector3D,
  { range, halfAngle }: { range: number; halfAngle: number },
): boolean {
  const offset = subtract3D(target3D, eye3D)
  const distance = length3D(offset)
  const facingLength = length3D(facing3D)
  if (distance > range || !facingLength) return false
  const horizontal = offset.x * facing3D.x + offset.z * facing3D.z
  const projection = horizontal + offset.y * facing3D.y
  return projection >= distance * facingLength * (cosine(halfAngle) - Number.EPSILON) && !query.sight(eye3D, target3D)
}

/**
 * Checks whether a sound reaches an observer.
 * @param query - World obstruction query.
 * @param ear3D - Listener position.
 * @param sound3D - Sound origin.
 * @param loudness - Sound intensity.
 * @param ask - Sight filters, including listener and source body ids to skip.
 */
export function hears(query: Sight, ear3D: Vector3D, sound3D: Vector3D, loudness: number, ask?: WorldAsk3D): boolean {
  const distance = length3D(subtract3D(sound3D, ear3D))
  return distance <= loudness && (distance <= loudness / 2 || !query.sight(ear3D, sound3D, ask))
}

/**
 * Writes sight and hearing results into an actor's rule flags.
 * @param memory - Rule memory for the current run.
 * @param id - Actor identifier.
 * @param canSee - Whether the target is visible.
 * @param canHear - Whether the sound is audible.
 */
export function senseFacts(memory: RuleMemory, id: string, canSee: boolean, canHear: boolean): void {
  setFlag(memory, `brain.${id}.sees`, canSee)
  setFlag(memory, `brain.${id}.hears`, canHear)
}
