import type { BuiltMesh } from '@automataframework/3d'
import { clamp, distance3D, type Vector3D } from '@automataframework/core'

// Split long paving edges so the pool reaches the middle of a cobble run.
function subdivide(mesh: BuiltMesh) {
  const fields = ['positions', 'normals', 'tangents', 'uv', 'lightmapUV', 'sky', 'bentNormals'] as const
  const count = mesh.sky.length
  const position = (index: number) => ({
    x: mesh.positions[index * 3]!,
    y: mesh.positions[index * 3 + 1]!,
    z: mesh.positions[index * 3 + 2]!,
  })
  const points = Array.from({ length: count }, (_, index) => position(index))
  const parents: [number, number][] = []
  const corners: number[] = []
  function split(a: number, b: number, c: number) {
    const ab = distance3D(points[a]!, points[b]!)
    const bc = distance3D(points[b]!, points[c]!)
    const ca = distance3D(points[c]!, points[a]!)
    const longest = Math.max(ab, bc, ca)
    if (longest <= 1.2) {
      corners.push(a, b, c)
      return
    }
    if (longest === bc) [a, b, c] = [b, c, a]
    else if (longest === ca) [a, b, c] = [c, a, b]
    const left = points[a]!,
      right = points[b]!
    const mid = points.length
    points.push({ x: (left.x + right.x) / 2, y: (left.y + right.y) / 2, z: (left.z + right.z) / 2 })
    parents.push([a, b])
    split(a, mid, c)
    split(mid, b, c)
  }
  for (let i = 0; i < count; i += 3) split(i, i + 1, i + 2)
  for (const field of fields) {
    const values = [...mesh[field]]
    const width = values.length / count
    for (const [a, b] of parents)
      for (let i = 0; i < width; i++) values.push((values[a * width + i]! + values[b * width + i]!) / 2)
    const output = corners.flatMap((index) => values.slice(index * width, (index + 1) * width))
    if (field === 'sky') mesh.sky = new Uint8Array(output)
    else if (field === 'bentNormals') mesh.bentNormals = new Int8Array(output)
    else mesh[field] = new Float32Array(output)
  }
}

export function paintCourtyard(meshes: BuiltMesh[], lamps: Vector3D[]) {
  const windows = [1.93, 5.99, 8].map((x) => ({ x, y: 1.3, z: 0.1 }))
  const pools = [...lamps, ...windows].map((source) => ({ source, ground: { x: source.x, y: 0, z: source.z } }))
  const amber = [1.55, 1.02, 0.46]
  const slate = [0.22, 0.28, 0.41]
  for (const mesh of meshes) {
    const paving = mesh.material === 'cobble'
    if (paving || !mesh.lightmapRegion) subdivide(mesh)
    const { positions } = mesh
    const glow = mesh.material === 'glow' ? 0.75 : 0
    const bytes = new Uint8Array(positions.length)
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i]!,
        y = positions[i + 1]!,
        z = positions[i + 2]!
      const wall = Math.abs(z)
      const joint = 1 - 0.68 * clamp(1 - (wall + Math.abs(y)) / 0.4)
      const eaves = 1 - 0.7 * clamp(1 - Math.abs(y - 2.8) / 0.35) * clamp(1.6 - wall)
      const corner = 1 - 0.55 * clamp(1 - Math.min(Math.abs(x), Math.abs(x - 9)) - wall)
      const shade = joint * eaves * corner
      const moonlight = paving ? 1.7 : 1 + 0.25 * clamp(1 - y / 0.6) + clamp((y - 2.45) / 0.7)
      let warmth = glow
      const point = { x, y, z }
      for (const { source, ground } of pools) {
        const distance = distance3D(point, source)
        warmth += clamp(1 - distance / 1.05) ** 4
        if (paving) warmth += 0.2 * clamp(1 - (distance3D(point, ground) / 0.9) ** 2) ** 3
      }
      for (let channel = 0; channel < 3; channel++) {
        const light = slate[channel]! * moonlight + amber[channel]! * warmth
        bytes[i + channel] = Math.round(clamp(light * shade * 128, 0, 255))
      }
    }
    mesh.paintedLight = bytes
  }
}
