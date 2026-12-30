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

/**
 * Sets the player's vertical field of view for shots that support it.
 * @param degrees - Degrees from 55 to 80, or undefined to use the game's lens.
 * @param own - Host receiving the preference.
 */
export function setPlayerFieldOfView(degrees: number | undefined, own: SimulationHost): void {
  if (degrees === undefined) delete own.playerFieldOfView
  else own.playerFieldOfView = clamp(degrees, 55, 80)
}

/**
 * Reads the player's preferred vertical field of view in degrees.
 * @param own - Renderer or host holding the setting.
 */
export function playerFieldOfView(own: SimulationHost | Renderer): number | undefined {
  return ('shared' in own ? rendererHost(own) : own).playerFieldOfView
}

/**
 * Enables or disables the movement of the eye with each step.
 * @param on - Whether to show head bob.
 * @param own - Host receiving the preference.
 */
export function setHeadBob(on: boolean, own: SimulationHost): void {
  own.headBob = on
}

/**
 * Reads whether to show head bob. Defaults to true.
 * @param own - Renderer or host holding the setting.
 */
export function headBob(own: SimulationHost | Renderer): boolean {
  return ('shared' in own ? rendererHost(own) : own).headBob
}
