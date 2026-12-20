import { setBlocker, type Blockers } from '@automataframework/extensions/paths'
import { setShapeEnabled3D } from '@automataframework/physics'

export function setPortal3D(blockers: Blockers, id: string, closed: boolean): void {
  if (!Object.hasOwn(blockers.closed, id)) throw new Error(`There is no blocker named "${id}".`)
  setShapeEnabled3D(id, 0, closed)
  setBlocker(blockers, id, closed)
}
