import type { Vector3D } from '@automataframework/core'

const cell = (y: number) => Math.floor(y * 20)
/** Metres from a point to the nearest of these triangles, searched up to 5 centimetres above and below it. */
export function distanceTo(points: Vector3D[], indices: number[]) {
  const bins = new Map<number, ReturnType<typeof triangle>[]>()
  for (let i = 0; i < indices.length; i += 3) {
    const corners = indices.slice(i, i + 3).map((index) => points[index]!) as [Vector3D, Vector3D, Vector3D]
    const face = triangle(...corners)
    for (let k = cell(face.low.y) - 1; k <= cell(face.high.y) + 1; k++) {
      if (!bins.has(k)) bins.set(k, [])
      bins.get(k)!.push(face)
    }
  }
  return (point: Vector3D) => {
    let best = Infinity
    for (const face of bins.get(cell(point.y)) ?? []) if (face.away(point) < best) best = face.squared(point, best)
    return Math.sqrt(best)
  }
}

/** Squared distance from a point to the segment between two others. */
function edge(start: Vector3D, end: Vector3D, { x, y, z }: Vector3D) {
  const ex = end.x - start.x,
    ey = end.y - start.y,
    ez = end.z - start.z
  const px = x - start.x,
    py = y - start.y,
    pz = z - start.z
  const t = Math.max(0, Math.min(1, (ex * px + ey * py + ez * pz) / (ex * ex + ey * ey + ez * ez || 1)))
  return (px - t * ex) ** 2 + (py - t * ey) ** 2 + (pz - t * ez) ** 2
}

/** Squared distances from one triangle, on plain numbers because a test asks for millions. */
function triangle(a: Vector3D, b: Vector3D, c: Vector3D) {
  const low = { x: Math.min(a.x, b.x, c.x), y: Math.min(a.y, b.y, c.y), z: Math.min(a.z, b.z, c.z) }
  const high = { x: Math.max(a.x, b.x, c.x), y: Math.max(a.y, b.y, c.y), z: Math.max(a.z, b.z, c.z) }
  const [ux, uy, uz] = [b.x - a.x, b.y - a.y, b.z - a.z]
  const [vx, vy, vz] = [c.x - a.x, c.y - a.y, c.z - a.z]
  const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
  const area = nx * nx + ny * ny + nz * nz
  return {
    low,
    high,
    /** Squared distance to the box around it, which the triangle cannot beat. */
    away({ x, y, z }: Vector3D) {
      const dx = Math.max(low.x - x, 0, x - high.x),
        dy = Math.max(low.y - y, 0, y - high.y),
        dz = Math.max(low.z - z, 0, z - high.z)
      return dx * dx + dy * dy + dz * dz
    },
    squared(point: Vector3D, best: number) {
      const px = point.x - a.x,
        py = point.y - a.y,
        pz = point.z - a.z
      const height = nx * px + ny * py + nz * pz
      if (height * height >= area * best) return best
      const u = (py * vz - pz * vy) * nx + (pz * vx - px * vz) * ny + (px * vy - py * vx) * nz
      const v = (uy * pz - uz * py) * nx + (uz * px - ux * pz) * ny + (ux * py - uy * px) * nz
      if (area && u >= 0 && v >= 0 && u + v <= area) return (height * height) / area
      return Math.min(best, edge(a, b, point), edge(b, c, point), edge(c, a, point))
    },
  }
}
