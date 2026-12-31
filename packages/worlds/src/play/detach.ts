import type { Engine, Simulation } from '@automataframework/core'
import { gone, detachPart3D as remove } from '../facts/detach.ts'
import { broken, breakPiece3D as smash } from '../facts/break.ts'
import { breaks, chunks, installPresentation } from '../loose/world.ts'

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
    installPresentation(target, gone)
    if (figure !== undefined && region !== undefined)
      target.systems({ onTick: [(simulation) => remove(simulation, figure, region, chunks)] })
    return
  }
  remove(target, figure!, region!, chunks)
}

/** Register breakable pieces and break one on the first tick.
 * @param engine - Builder for the game.
 * @param simulation - Running simulation in which to break the piece immediately.
 * @param piece - Scene object path matching the body and partition.
 * @example `breakPiece3D(engine, 'panel')`
 */
export function breakPiece3D(engine: Engine, piece: string): void
/** Register once to let gameplay choose when a piece breaks.
 * @param engine - Builder for the game.
 */
export function breakPiece3D(engine: Engine): void
/** Remove a piece once and save its absence.
 * @param simulation - Running game with breakable pieces registered.
 * @param piece - Scene object path matching the body and partition.
 */
export function breakPiece3D(simulation: Simulation, piece: string): void
export function breakPiece3D(target: Engine | Simulation, piece?: string): void {
  if ('systems' in target) {
    installPresentation(target, broken)
    if (piece !== undefined) target.systems({ onTick: [(simulation) => smash(simulation, piece, breaks)] })
  } else smash(target, piece!, breaks)
}
