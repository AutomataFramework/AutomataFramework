import { doorAction, type Simulation, type SimulationHost } from '@automataframework/core'
import { setBlocker, type Blockers } from '@automataframework/extensions/paths'
import { setShapeEnabled3D } from '@automataframework/physics'

export function setPortal3D(
  simulation: SimulationHost | Simulation,
  blockers: Blockers,
  id: string,
  closed: boolean,
): void {
  if (!Object.hasOwn(blockers.closed, id)) throw new Error(`There is no blocker named "${id}".`)
  setShapeEnabled3D(simulation, id, 0, closed)
  setBlocker(blockers, id, closed)
}

export function portalAction3D(read: (simulation: Simulation) => Blockers) {
  return doorAction((simulation, id, open) => setPortal3D(simulation, read(simulation), id, !open))
}
