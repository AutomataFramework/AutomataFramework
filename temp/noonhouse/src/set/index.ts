import type { BuiltMesh } from '@automataframework/3d'
import { furnishCourt } from './court.ts'
import { furnishDome } from './dome.ts'
import { furnishHall } from './hall.ts'
import { collection } from './parts.ts'

/** Everything in the house that never moves and that the bake does not know. */
export function furnish(): BuiltMesh[] {
  const set = collection(3000)
  furnishHall(set)
  furnishCourt(set)
  furnishDome(set)
  return set.meshes()
}
