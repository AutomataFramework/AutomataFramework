import type { Simulation, RuleMemory, Vector3D, WorldQuery3D } from '@automataframework/core'
import { type MapFile, pinMap, updateMap } from '@automataframework/extensions/maps'
import { type MapPlane, fromMap2D, toMap2D } from './plane.ts'

/**
 * Updates map discoveries from a spatial position.
 * @param simulation - Simulation that owns the state.
 * @param file - Map definition.
 * @param memory - Rule memory for the current run.
 * @param plane - World-to-map transform.
 * @param position3D - Player position.
 */
export function updateMap3D(
  simulation: Simulation,
  file: MapFile,
  memory: RuleMemory,
  plane: MapPlane,
  position3D: Vector3D,
): void {
  updateMap(simulation, file, memory, toMap2D(plane, position3D))
}

/**
 * Places a map marker at a projected world position.
 * @param file - Map definition.
 * @param memory - Rule memory for the current run.
 * @param plane - World-to-map transform.
 * @param position3D - World position to mark.
 */
export function pinMap3D(file: MapFile, memory: RuleMemory, plane: MapPlane, position3D: Vector3D): number | null {
  return pinMap(file, memory, toMap2D(plane, position3D))
}

/**
 * Finds the ground position of a named map place.
 * @param file - Map definition.
 * @param id - Place identifier.
 * @param plane - Map-to-world transform.
 * @param query - World ground lookup.
 * @param reach - Ground search distance.
 */
export function mapPlace(
  file: MapFile,
  id: string,
  plane: MapPlane,
  query: Pick<WorldQuery3D, 'ground'>,
  reach: number,
): Vector3D | null {
  const place = file.places.find((entry) => entry.id === id)
  return place ? fromMap2D(plane, place.position2D, query, reach) : null
}
