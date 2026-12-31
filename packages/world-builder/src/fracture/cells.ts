import { add3D, cross, dot, scale3D, seededRandom, subtract3D, type Vector3D } from '@automataframework/core'
import { clipCell } from './clip.ts'

type Settings = { cells: number; seed: number; inside: string }
type Piece = {
  vertices: Vector3D[]
  faces: { indices: [number, number, number]; material: string }[]
}

function scatter({ vertices, faces }: Piece, { cells, seed }: Settings) {
  if (!Number.isInteger(cells) || cells < 4 || cells > 64) throw RangeError('Expected 4 to 64 cells.')
  if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) throw RangeError('Invalid fracture seed.')
  const random = seededRandom(seed)
  function interval(axis: keyof Vector3D) {
    const values = vertices.map((point) => point[axis])
    const low = Math.min(...values)
    const width = Math.max(...values) - low
    if (!(width > 0 && Number.isFinite(width))) throw Error('Empty fracture bounds.')
    return () => low + width * random()
  }
  const x = interval('x'),
    y = interval('y'),
    z = interval('z')
  const planes = faces.map(({ indices: [first, second, third] }) => {
    const origin = vertices[first]!
    const normal = cross(subtract3D(vertices[second]!, origin), subtract3D(vertices[third]!, origin))
    return (point: Vector3D) => dot(normal, subtract3D(point, origin)) < 0
  })
  function sample() {
    for (let attempt = 0; attempt < 64; attempt++) {
      const point = { x: x(), y: y(), z: z() }
      if (planes.every((contains) => contains(point))) return point
    }
    // A thin, oblique hull may fill very little of its box. Positive weights keep the fallback inside.
    let sum = { x: 0, y: 0, z: 0 },
      total = 0
    for (const vertex of vertices) {
      const weight = 1 + random()
      sum = add3D(sum, scale3D(vertex, weight))
      total += weight
    }
    const point = scale3D(sum, 1 / total)
    if (!planes.every((contains) => contains(point))) throw Error('Expected a convex piece with outward faces.')
    return point
  }
  const sites: Vector3D[] = []
  for (let index = 0; index < cells; index++) {
    let best: Vector3D | undefined,
      separation = 0
    for (let candidate = 0; candidate < 4; candidate++) {
      const point = sample()
      const nearest = Math.min(
        ...sites.map((other) => {
          const offset = subtract3D(point, other)
          return dot(offset, offset)
        }),
      )
      if (nearest > separation) {
        best = point
        separation = nearest
      }
    }
    if (!best) throw Error('Cannot separate fracture sites.')
    sites.push(best)
  }
  return sites
}

/** The piece is a closed convex mesh with shared vertex indices and outward winding. */
export function fracture3D(piece: Piece, settings: Settings) {
  const sites = scatter(piece, settings)
  const polygons = piece.faces.map(({ indices, material }) => ({
    points: indices.map((index) => piece.vertices[index]!),
    material,
    cap: false,
  }))
  return sites.map((site) => clipCell(polygons, site, sites, settings.inside))
}
