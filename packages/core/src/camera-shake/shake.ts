import { clamp, lerp, smoothStep } from '../numbers/numbers.ts'
import { secondsFromTicks } from '../numbers/timers.ts'
import { add2D, clampLength2D, scale2D, type Vector2D } from '../numbers/vector-2d.ts'

/** Linear trauma decay, noise intervals per second and kick duration in ticks. */
export type CameraShakeSettings = { decayPerSecond: number; noiseSpeed: number; kickTicks: number }
/** Default timing for camera feedback. */
export const cameraShakeDefaults: CameraShakeSettings = { decayPerSecond: 2, noiseSpeed: 18, kickTicks: 9 }
/** Maximum travel per unit of noise or kick, in pixels or world units, and rotation in radians. */
export const cameraShakeLimits = {
  offsetPixels: { x: 14, y: 11 },
  offset3D: { x: 0.14, y: 0.11 },
  rollRadians: 0.045,
  rotateRadians: 0.0209,
  kickPixels: 10,
  kick3D: 0.1,
} as const

/** Stores independent start times for continuous shake and a directional kick. */
export type CameraShakeState = { trauma: number; tick: number; seed: number; kick2D: Vector2D; kickTick: number }
/** Unitless noise scaled by amount, its amplitude bound and the remaining screen-space kick. */
export type CameraShakeSample = { across: number; up: number; roll: number; kick2D: Vector2D; amount: number }

/** Starts a stationary camera with no residual motion. */
export function cameraShakeState(): CameraShakeState {
  return { trauma: 0, tick: 0, seed: 0, kick2D: { x: 0, y: 0 }, kickTick: 0 }
}

/**
 * Returns the remaining trauma before squaring it for display.
 * @param impulse - Latest impulses.
 * @param time - Tick including fractional progress.
 * @param settings - Shake timing.
 */
export function cameraTrauma(impulse: CameraShakeState, time: number, settings = cameraShakeDefaults): number {
  const elapsed = secondsFromTicks(Math.max(0, time - impulse.tick))
  return clamp(impulse.trauma - elapsed * settings.decayPerSecond)
}

/**
 * Adds an impact without switching noise streams while shake is active.
 * @param state - Previous impulses.
 * @param amount - Trauma to add.
 * @param tick - Impact tick.
 * @param seed - Seed to use when starting from rest.
 * @param settings - Shake timing.
 */
export function addCameraTrauma(
  state: CameraShakeState,
  amount: number,
  tick: number,
  seed: number,
  settings = cameraShakeDefaults,
): CameraShakeState {
  const level = cameraTrauma(state, tick, settings)
  return { ...state, trauma: clamp(level + amount), tick, seed: level > 0 ? state.seed : seed }
}

function remainingKick(state: CameraShakeState, time: number, settings: CameraShakeSettings) {
  const share = settings.kickTicks > 0 ? clamp(1 - (time - state.kickTick) / settings.kickTicks) : 0
  return scale2D(state.kick2D, share)
}

/**
 * Combines a screen-space kick with any remaining displacement. An absent direction adds no kick.
 * @param state - Previous impulses.
 * @param strength - Fraction of full displacement.
 * @param direction2D - Screen direction of the impact.
 * @param tick - Impact tick.
 * @param settings - Shake timing.
 */
export function addCameraKick(
  state: CameraShakeState,
  strength: number,
  direction2D: Vector2D | undefined,
  tick: number,
  settings = cameraShakeDefaults,
): CameraShakeState {
  if (!(strength > 0) || !direction2D || (!direction2D.x && !direction2D.y)) return { ...state }
  const prior = remainingKick(state, tick, settings)
  const kick = add2D(prior, scale2D(direction2D, strength))
  return { ...state, kick2D: clampLength2D(kick, 1), kickTick: tick }
}

function gradient(seed: number, index: number) {
  let hash = Math.imul(index, 0x9e3779b1) ^ seed
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d)
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b)
  return (hash ^ (hash >>> 16)) / 0x80000000
}

/**
 * Samples continuous seeded gradient noise between minus one and one.
 * @param seed - Noise stream.
 * @param position - Fractional position along the stream.
 */
export function shakeNoise(seed: number, position: number): number {
  const index = Math.floor(position)
  const fraction = position - index
  const left = gradient(seed, index) * fraction
  const right = gradient(seed, index + 1) * (fraction - 1)
  return 2 * lerp(left, right, smoothStep(fraction))
}

/**
 * Samples three noise channels and an independent kick without advancing the state.
 * @param state - Latest impulses.
 * @param time - Tick including fractional progress.
 * @param settings - Shake timing.
 */
export function sampleCameraShake(
  state: CameraShakeState,
  time: number,
  settings = cameraShakeDefaults,
): CameraShakeSample {
  const trauma = cameraTrauma(state, time, settings)
  const amount = trauma * trauma
  const position = secondsFromTicks(time) * settings.noiseSpeed
  return {
    across: amount * shakeNoise(state.seed, position),
    up: amount * shakeNoise(state.seed, position + 100),
    roll: amount * shakeNoise(state.seed, position + 200),
    kick2D: remainingKick(state, time, settings),
    amount,
  }
}

/** Trauma from a fatal hit. */
export const deathTrauma = 0.5

/**
 * Scales hard landings by the speed above the landing threshold.
 * @param speed - Downward impact speed.
 * @param hardLanding - Speed at which hard landings begin.
 */
export function landingTrauma(speed: number, hardLanding: number): number {
  return hardLanding > 0 ? clamp((speed - hardLanding) / hardLanding) * deathTrauma : 0
}

/**
 * Scales a hit by the fraction of total health lost.
 * @param share - Fraction of health removed.
 */
export function damageTrauma(share: number): number {
  return clamp(share) * deathTrauma
}
