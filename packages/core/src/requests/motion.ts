import { clamp } from '../numbers/numbers.ts'
import type { SimulationHost } from '../world/host.ts'
import type { Renderer } from '../engine/types.ts'
import { rendererHost } from '../simulation/renderer.ts'

type Level = 0 | 1 | 2
/**
 * Sets the motion preference for a host.
 * @param level - Requested motion level.
 * @param own - Host receiving the preference.
 */
export function setMotion(level: Level, own: SimulationHost): void {
  own.motion = level
}
/** Read the player's motion reduction setting.
 * @param own - Renderer or simulation host holding the setting.
 * @example `motionLevel(renderer)`
 */
export function motionLevel(own: SimulationHost | Renderer): Level {
  return 'shared' in own ? rendererHost(own).motion : own.motion
}

/**
 * Sets the player's camera shake gain between zero and two.
 * @param share - Multiplier for noise and kick.
 * @param own - Host receiving the preference.
 */
export function setShakeStrength(share: number, own: SimulationHost): void {
  own.shakeStrength = clamp(share, 0, 2)
}

/**
 * Reads the player's camera shake gain.
 * @param own - Renderer or host holding the setting.
 */
export function shakeStrength(own: SimulationHost | Renderer): number {
  return 'shared' in own ? rendererHost(own).shakeStrength : own.shakeStrength
}
