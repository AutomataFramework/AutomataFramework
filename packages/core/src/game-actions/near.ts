import type { Simulation, SimulationView } from '../engine/types.ts'
import { findSubject } from '../subjects/find.ts'
import { distance2D } from '../numbers/vector-2d.ts'
import { distance3D } from '../numbers/vector-3d.ts'

/**
 * Measures the distance between two named subjects.
 * @param simulation - Simulation resolving the subjects.
 * @param who - Starting subject name.
 * @param target - Destination subject name.
 * @param player - Player used for relative names.
 */
export function subjectDistance(simulation: Simulation | SimulationView, who: string, target: string, player?: number) {
  const first = findSubject(simulation, who, player)?.place
  const second = findSubject(simulation, target, player)?.place
  if (!first || !second) return
  if ('z' in first && 'z' in second) return distance3D(first, second)
  if (!('z' in first) && !('z' in second)) return distance2D(first, second)
}
