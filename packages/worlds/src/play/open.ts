import type { Vector3D, Simulation, SimulationHost } from '@automataframework/core'
import { addSceneBodies3D, addBody3D, setShapeEnabled3D, worldQuery3D } from '@automataframework/physics'
import { fairGrow } from '../environment/area.ts'
import type { BuiltWorld } from './read.ts'

/**
 * Installs a built world's scene bodies and portals.
 * @param simulation - Simulation or host receiving the world.
 * @param world - Built geometry and portal data.
 */
export function openBuiltWorld(simulation: SimulationHost | Simulation, world: BuiltWorld) {
  addSceneBodies3D(simulation, world.scene, { grow: fairGrow })
  for (const portal of world.portals) {
    if (!portal.door || !portal.walkable) continue
    const { id, a2D, b2D, bottom, top, clearance } = portal
    const x = ((b2D[1] - a2D[1]) * 0.02) / clearance.width,
      z = ((a2D[0] - b2D[0]) * 0.02) / clearance.width
    const points3D = [a2D, b2D].flatMap(([u, v]) =>
      [bottom, top].flatMap((y) => [
        { x: u + x, y, z: v + z },
        { x: u - x, y, z: v - z },
      ]),
    )
    addBody3D(
      simulation,
      id,
      { type: 'static', shapes: [{ shape: 'hull', layer: 'world', points3D }] },
      { x: 0, y: 0, z: 0 },
    )
    setShapeEnabled3D(simulation, id, 0, world.blockers.closed[id]!)
  }
  const query = worldQuery3D(simulation)
  return {
    ...query,
    areasAt(point: Vector3D) {
      const areas = new Set(query.areasAt(point))
      for (const sector of world.sectors) {
        if (sector.triangles.some((triangle) => inside(triangle, point))) areas.add(sector.id)
      }
      return [...areas].toSorted()
    },
  }
}

function inside(triangle: BuiltWorld['sectors'][number]['triangles'][number], { x, y, z }: Vector3D) {
  let floor = 0,
    ceiling = 0,
    total = 0
  for (const [index, vertex] of triangle.entries()) {
    const [a, b] = triangle[(index + 1) % 3]!.point2D
    const [c, d] = triangle[(index + 2) % 3]!.point2D
    const weight = (a - x) * (d - z) - (b - z) * (c - x)
    if (weight < 0) return false
    floor += weight * vertex.floor
    ceiling += weight * vertex.ceiling
    total += weight
  }
  return total > 0 && y * total >= floor && y * total <= ceiling
}
