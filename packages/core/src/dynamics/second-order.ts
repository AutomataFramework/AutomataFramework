// oxlint-disable-next-line oxc/approx-constant -- The replay contract specifies both constants as literals.
const PI = 3.141592653589793
const TAU = 6.283185307179586

/** Frequency in hertz, damping relative to critical damping and response to target motion. */
export type SecondOrderSettings = { frequency: number; dampingRatio: number; initialResponse?: number }
/** Position, units per second and the last sampled target. */
export type SecondOrderState = { value: number; velocity: number; previousTarget: number }
/** Unwrapped angle and target in radians, with angular velocity in radians per second. */
export type SecondOrderAngleState = SecondOrderState
/** Coefficients shared by all components or array entries in one step. */
export type SecondOrderStep = { seconds: number; k1: number; k3: number; stableK2: number }

/**
 * Starts at rest with the target at the initial position.
 * @param value - Initial position.
 */
export function secondOrderState(value = 0): SecondOrderState {
  return { value, velocity: 0, previousTarget: value }
}

/**
 * Starts an unwrapped rotation at rest.
 * @param radians - Initial angle.
 * @example `const facing = secondOrderAngleState(angleOf(0, -1))`
 */
export function secondOrderAngleState(radians = 0): SecondOrderAngleState {
  return secondOrderState(radians)
}

/**
 * Prepares one integration interval. At 60 Hz the damping bound preserves the authored
 * frequency below 4.77 * substeps / dampingRatio Hz. For 14 Hz at a damping ratio
 * of 1.15, use four substeps per tick. The acceleration bound also limits light damping.
 * @param settings - Response to position and target motion.
 * @param seconds - Time per substep, capped at a quarter second.
 */
export function secondOrderStep(settings: SecondOrderSettings, seconds: number): SecondOrderStep {
  const frequency = Math.max(settings.frequency, 0.0001)
  const rate = TAU * frequency
  const k1 = settings.dampingRatio / (PI * frequency)
  const k2 = 1 / (rate * rate)
  const k3 = ((settings.initialResponse ?? 0) * settings.dampingRatio) / rate
  const step = seconds > 0 ? Math.min(seconds, 0.25) : 0
  const stableK2 = Math.max(k2, (step * step) / 2 + (step * k1) / 2, step * k1)
  return { seconds: step, k1, k3, stableK2 }
}

/**
 * Highest frequency in hertz that preserves the authored response. A stopped step has no upper bound.
 * @param dampingRatio - Damping relative to critical damping.
 * @param seconds - Time per substep, capped at a quarter second.
 */
export function secondOrderCeiling(dampingRatio: number, seconds: number): number {
  if (!(seconds > 0)) return Infinity
  const step = Math.min(seconds, 0.25)
  const damping = Math.max(0, dampingRatio)
  if (!Number.isFinite(damping)) return 0
  const accelerationBound = Math.sqrt(damping * damping + 2) - damping
  const bound = damping > 0.5 ? Math.min(1 / (2 * damping), accelerationBound) : accelerationBound
  const frequency = bound / (TAU * step)
  // Rounding the boundary up can engage stabilization by a few units in the last place.
  const rate = TAU * frequency
  const { stableK2 } = secondOrderStep({ frequency, dampingRatio: damping }, step)
  return stableK2 > 1 / (rate * rate) ? frequency * (1 - 4 * Number.EPSILON) : frequency
}

/**
 * Advances one scalar position without allocating state.
 * @param value - Previous position.
 * @param velocity - Previous velocity.
 * @param step - Coefficients for this interval.
 */
export function secondOrderValue(value: number, velocity: number, step: SecondOrderStep): number {
  return value + step.seconds * velocity
}

/**
 * Advances velocity after computing the new position with secondOrderValue.
 * @param nextValue - Position at the end of this interval.
 * @param velocity - Previous velocity.
 * @param target - Current target.
 * @param targetVelocity - Change in target divided by the step length in seconds.
 * @param step - Coefficients for this interval.
 */
export function secondOrderVelocity(
  nextValue: number,
  velocity: number,
  target: number,
  targetVelocity: number,
  step: SecondOrderStep,
): number {
  const { seconds, k1, k3, stableK2 } = step
  return velocity + (seconds * (target + k3 * targetVelocity - nextValue - k1 * velocity)) / stableK2
}

export function stepComponent(
  value: number,
  velocity: number,
  previousTarget: number,
  target: number,
  step: SecondOrderStep,
): SecondOrderState {
  const targetVelocity = (target - previousTarget) / step.seconds
  const nextValue = secondOrderValue(value, velocity, step)
  const nextVelocity = secondOrderVelocity(nextValue, velocity, target, targetVelocity, step)
  return {
    value: Number.isFinite(nextValue) ? nextValue : target,
    velocity: Number.isFinite(nextVelocity) ? nextVelocity : 0,
    previousTarget: target,
  }
}

/**
 * Follows a scalar target. An initial response of two cancels steady lag at constant target speed.
 * @param state - Previous sample.
 * @param target - Desired position.
 * @param settings - Frequency, damping and initial response.
 * @param seconds - Elapsed time.
 */
export function stepSecondOrder(
  state: SecondOrderState,
  target: number,
  settings: SecondOrderSettings,
  seconds: number,
): SecondOrderState {
  if (!(seconds > 0) || !Number.isFinite(target)) return { ...state }
  return stepComponent(state.value, state.velocity, state.previousTarget, target, secondOrderStep(settings, seconds))
}

/**
 * Removes complete turns to give an angle from minus pi inclusive to pi exclusive.
 * @param radians - Angle to wrap.
 */
export function wrapAngle(radians: number): number {
  return radians - TAU * Math.round(radians / TAU)
}

/**
 * Follows the shortest arc while keeping the accumulated angle unwrapped.
 * @param state - Previous rotation.
 * @param target - Desired angle in radians.
 * @param settings - Frequency, damping and initial response.
 * @param seconds - Elapsed time.
 * @example `stepSecondOrderAngle(facing, angleOf(direction.x, direction.z), starterTurn, secondsFromTicks(1))`
 */
export function stepSecondOrderAngle(
  state: SecondOrderAngleState,
  target: number,
  settings: SecondOrderSettings,
  seconds: number,
): SecondOrderAngleState {
  if (!(seconds > 0) || !Number.isFinite(target)) return { ...state }
  if (!Number.isFinite(state.value)) return secondOrderAngleState(target)
  const error = wrapAngle(target - state.value)
  return stepSecondOrder(state, state.value + error, settings, seconds)
}

/**
 * Applies implicit linear drag to one velocity.
 * @param velocity - Speed before drag.
 * @param ratePerSecond - Drag rate.
 * @param seconds - Elapsed time.
 */
export function decayVelocity(velocity: number, ratePerSecond: number, seconds: number): number {
  return velocity / (1 + ratePerSecond * seconds)
}
