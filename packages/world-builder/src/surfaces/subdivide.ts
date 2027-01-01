import { length3D, subtract3D, type Vector3D } from '@automataframework/core'

const distance = (a: Vector3D, b: Vector3D) => length3D(subtract3D(a, b))

// A plain wall has only edge vertices. Give the corner stream interior samples
// without changing the collision mesh, navigation triangles or lightmap charts.
export function subdivide(points: Vector3D[]) {
  const result: Vector3D[] = []
  function split(a: Vector3D, b: Vector3D, c: Vector3D, depth: number) {
    const ab = distance(a, b),
      bc = distance(b, c),
      ca = distance(c, a)
    const longest = Math.max(ab, bc, ca)
    if (longest <= 0.5 || depth === 10) {
      result.push(a, b, c)
      return
    }
    if (longest === bc) [a, b, c] = [b, c, a]
    else if (longest === ca) [a, b, c] = [c, a, b]
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }
    split(a, middle, c, depth + 1)
    split(middle, b, c, depth + 1)
  }
  for (let i = 0; i < points.length; i += 3) split(points[i]!, points[i + 1]!, points[i + 2]!, 0)
  return result
}
