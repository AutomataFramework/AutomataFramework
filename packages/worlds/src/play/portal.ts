import { doorAction, type Simulation, type SimulationHost } from '@automataframework/core'
import { setBlocker, type Blockers } from '@automataframework/extensions/paths'
import { setShapeEnabled3D } from '@automataframework/physics'

/**
 * Updates a portal's physical and navigation state.
 * @param simulation - Simulation that owns the state.
 * @param blockers - Navigation closures.
 * @param id - Portal ID.
 * @param closed - Whether the portal blocks passage.
 */
export function setPortal(
  simulation: SimulationHost | Simulation,
  blockers: Blockers,
  id: string,
  closed: boolean,
): void {
  if (!Object.hasOwn(blockers.closed, id)) throw new Error(`There is no blocker named "${id}".`)
  setShapeEnabled3D(simulation, id, 0, closed)
  setBlocker(blockers, id, closed)
}

/**
 * Creates a door action backed by world portals.
 * @param read - Gets navigation blockers for a simulation.
 */
export function portalAction(read: (simulation: Simulation) => Blockers) {
  return doorAction((simulation, id, open) => setPortal(simulation, read(simulation), id, !open))
}
