const turn = 2 * Math.PI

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
  const rate = turn * frequency
  const k1 = settings.dampingRatio / (Math.PI * frequency)
  const k2 = 1 / (rate * rate)
  const k3 = ((settings.initialResponse ?? 0) * settings.dampingRatio) / rate
  const step = seconds > 0 ? Math.min(seconds, 0.25) : 0
  const stableK2 = Math.max(k2, (step * step) / 2 + (step * k1) / 2, step * k1)
  return { seconds: step, k1, k3, stableK2 }
}

/**
 * Advances one scalar position without allocating state.
 * @param value - Previous position.
 * @param velocity - Previous velocity.
 * @param target - Current target, also the recovery position.
 * @param step - Coefficients for this interval.
 */
export function secondOrderValue(value: number, velocity: number, target: number, step: SecondOrderStep): number {
  if (!step.seconds || !Number.isFinite(target)) return value
  const next = value + step.seconds * velocity
  return Number.isFinite(next) ? next : target
}

/**
 * Advances velocity from the same inputs as secondOrderValue. Write both results after computing them.
 * @param value - Previous position.
 * @param velocity - Previous velocity.
 * @param previousTarget - Target at the previous sample.
 * @param target - Current target.
 * @param step - Coefficients for this interval.
 */
export function secondOrderVelocity(
  value: number,
  velocity: number,
  previousTarget: number,
  target: number,
  step: SecondOrderStep,
): number {
  const { seconds, k1, k3, stableK2 } = step
  if (!seconds || !Number.isFinite(target)) return velocity
  const targetVelocity = (target - previousTarget) / seconds
  const nextValue = value + seconds * velocity
  const next = velocity + (seconds * (target + k3 * targetVelocity - nextValue - k1 * velocity)) / stableK2
  return Number.isFinite(next) ? next : 0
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
  const step = secondOrderStep(settings, seconds)
  const value = secondOrderValue(state.value, state.velocity, target, step)
  const velocity = secondOrderVelocity(state.value, state.velocity, state.previousTarget, target, step)
  return { value, velocity, previousTarget: target }
}

/**
 * Removes complete turns to give an angle from minus pi inclusive to pi exclusive.
 * @param radians - Angle to wrap.
 */
export function wrapAngle(radians: number): number {
  return radians - turn * Math.round(radians / turn)
}

/**
 * Follows the shortest arc while keeping the accumulated angle unwrapped.
 * @param state - Previous rotation.
 * @param target - Desired angle in radians.
 * @param settings - Frequency, damping and initial response.
 * @param seconds - Elapsed time.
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
