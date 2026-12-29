import { DEFAULT_QUERY_FILTER, findPath, FindPathResultFlags, type NavMesh } from 'navcat'
import { generateSoloNavMesh } from 'navcat/blocks'
import type { Vec3 } from 'math'
import type { CompiledSectors } from '../plan-compile/compile.ts'
import { standingHeight } from '../plan-compile/compile.ts'
import { wallCorners } from '../surfaces/spans.ts'
import { coordinates, walkableGround3D } from '../plan-compile/ground.ts'

/** Stores a built navigation mesh. */
export type NavigationMeshFile = { format: 1; mesh: NavMesh }

export function bakeNavigationMesh3D(plan: CompiledSectors): NavigationMeshFile {
  const positions: number[] = []
  const indices: number[] = []
  function triangle(a: Vec3, b: Vec3, c: Vec3) {
    const start = positions.length / 3
    positions.push(...a, ...b, ...c)
    indices.push(start, start + 1, start + 2)
  }
  for (const [a, b, c] of walkableGround3D(plan)) {
    const upward = (b[2] - a[2]) * (c[0] - a[0]) > (b[0] - a[0]) * (c[2] - a[2])
    if (upward) triangle(a, b, c)
    else triangle(a, c, b)
  }
  // Shared edges are passable only where an opening cuts the wall.
  for (const wall of plan.walls) {
    for (const span of wall.spans) {
      const [a, b, c, d] = wallCorners(span).map(coordinates)
      triangle(a!, b!, c!)
      triangle(a!, c!, d!)
    }
  }
  const cellSize = 0.1
  const cellHeight = 0.05
  const radius = 0.3
  const climb = 0.5
  const { navMesh } = generateSoloNavMesh(
    { positions, indices },
    {
      cellSize,
      cellHeight,
      walkableRadiusWorld: radius,
      walkableRadiusVoxels: Math.ceil(radius / cellSize),
      walkableClimbWorld: climb,
      walkableClimbVoxels: Math.ceil(climb / cellHeight),
      walkableHeightWorld: standingHeight,
      walkableHeightVoxels: Math.ceil(standingHeight / cellHeight),
      walkableSlopeAngleDegrees: 45,
      borderSize: 0,
      minRegionArea: 8,
      mergeRegionArea: 20,
      maxSimplificationError: 1.3,
      maxEdgeLength: 12,
      maxVerticesPerPoly: 5,
      detailSampleDistance: 6 * cellSize,
      detailSampleMaxError: cellHeight,
    },
  )
  return { format: 1, mesh: navMesh }
}

/**
 * Finds a path between two positions on a navigation mesh.
 * @param file - Navigation mesh.
 * @param from3D - Starting world position.
 * @param to3D - Destination world position.
 */
export function navigationPath(file: NavigationMeshFile, from3D: Vec3, to3D: Vec3) {
  if (file.format !== 1) throw Error('Unsupported navigation mesh format.')
  const { flags, path, success } = findPath(file.mesh, from3D, to3D, [0.5, 0.5, 0.5], DEFAULT_QUERY_FILTER)
  const points3D = path.map((point) => point.position)
  if (flags & FindPathResultFlags.PARTIAL_PATH) return { status: 'partial', points3D } as const
  if (success && flags & FindPathResultFlags.COMPLETE_PATH) return { status: 'complete', points3D } as const
  return { status: 'failed', points3D } as const
}
