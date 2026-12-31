import type { Engine, Simulation } from '@automataframework/core'
import { gone, detachPart3D as remove } from '../facts/detach.ts'
import { chunks, installPresentation } from '../loose/world.ts'

const installed = Symbol('detachable figures')

/** Marks a figure region as gone and notifies its sockets.
 * @param engine - Builder that registers detachment and optionally schedules it for the first tick with this figure.
 * @param simulation - Running simulation in which to detach the region immediately.
 * @param figure - Loaded figure id.
 * @param region - Named region of that figure.
 */
export function detachPart3D(engine: Engine, figure: string, region: string): void
/** Register once without a region to let gameplay choose the tick.
 * @param engine - Builder for the game.
 */
export function detachPart3D(engine: Engine): void
/** Detach during gameplay after registering with the engine.
 * @param simulation - Simulation that owns the figure.
 * @param figure - Loaded figure id.
 * @param region - Name of the region to detach.
 */
export function detachPart3D(simulation: Simulation, figure: string, region: string): void
export function detachPart3D(target: Engine | Simulation, figure?: string, region?: string): void {
  if ('systems' in target) {
    if (!(installed in target)) {
      installPresentation(target.shared(gone), gone)
      Object.defineProperty(target, installed, { value: true })
    }
    if (figure !== undefined && region !== undefined)
      target.systems({ onTick: [(simulation) => remove(simulation, figure, region, chunks)] })
    return
  }
  remove(target, figure!, region!, chunks)
}
