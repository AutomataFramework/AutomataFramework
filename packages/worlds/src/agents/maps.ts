import type { Simulation, RuleMemory, Vector3D, WorldQuery3D } from '@automataframework/core'
import { type MapFile, pinMap, updateMap } from '@automataframework/extensions/maps'
import { type MapPlane, fromMap2D, toMap2D } from './plane.ts'

export function updateMap3D(
  simulation: Simulation,
  file: MapFile,
  memory: RuleMemory,
  plane: MapPlane,
  position3D: Vector3D,
): void {
  updateMap(simulation, file, memory, toMap2D(plane, position3D))
}

export function pinMap3D(file: MapFile, memory: RuleMemory, plane: MapPlane, position3D: Vector3D): number | null {
  return pinMap(file, memory, toMap2D(plane, position3D))
}

export function mapPlace3D(
  file: MapFile,
  id: string,
  plane: MapPlane,
  query: Pick<WorldQuery3D, 'ground'>,
  reach: number,
): Vector3D | null {
  const place = file.places.find((entry) => entry.id === id)
  return place ? fromMap2D(plane, place.position2D, query, reach) : null
}
