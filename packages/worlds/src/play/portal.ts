import { setBlocker, type Blockers } from '@automataframework/extensions/paths'
import { setShapeEnabled3D } from '@automataframework/physics'

export function setPortal3D(
  simulation: import('@automataframework/core').SimulationHost | import('@automataframework/core').Simulation,
  blockers: Blockers,
  id: string,
  closed: boolean,
): void {
  if (!Object.hasOwn(blockers.closed, id)) throw new Error(`There is no blocker named "${id}".`)
  setShapeEnabled3D(simulation, id, 0, closed)
  setBlocker(blockers, id, closed)
}
