import type { SimulationHost } from '../world/host.ts'
import type { Renderer } from '../engine/types.ts'
import { rendererHost } from '../simulation/renderer.ts'

type Level = 0 | 1 | 2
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
