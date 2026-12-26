import { environmentHeader } from '../../shaders/vintage/light/layout.ts'
import { clamp } from '@automataframework/core'
import { type BuiltMesh3D, type Lifetime3D, own3D, dispose3D } from '../../index.ts'
import type { VintageSettings3D } from './settings.ts'

type Wall = [number, number, number, number, number, number, number, number]
// Shell fans have a single apex and a vertical opposite edge. Interpolating
// both heights preserves sloping sills, lintels and split portal corners.
function shellWalls3D(meshes: readonly BuiltMesh3D[]) {
  const walls: Wall[] = []
  for (const { positions, normals, material, lightmapRegion } of meshes) {
    if (!lightmapRegion || material === 'glass' || material?.startsWith('decal-')) continue
    for (let start = 0; start < positions.length; start += 9) {
      if (Math.abs(normals[start + 1]!) > 0.0001) continue
      for (let corner = 0; corner < 3; corner++) {
        const a = start + corner * 3,
          b = start + ((corner + 1) % 3) * 3,
          c = start + ((corner + 2) % 3) * 3
        if (positions[b] !== positions[c] || positions[b + 2] !== positions[c + 2]) continue
        const low = Math.min(positions[b + 1]!, positions[c + 1]!),
          high = Math.max(positions[b + 1]!, positions[c + 1]!)
        walls.push([
          positions[a]!,
          positions[a + 2]!,
          positions[b]!,
          positions[b + 2]!,
          positions[a + 1]!,
          low,
          positions[a + 1]!,
          high,
        ])
        break
      }
    }
  }
  return walls
}

// A compiled ceiling faces down. Use its bounds when the caller only has the shell.
function shellRoofs3D(meshes: readonly BuiltMesh3D[]) {
  const roofs: number[][] = []
  for (const { lightmapRegion, positions, normals } of meshes) {
    if (!lightmapRegion || !(normals[1]! < -0.7)) continue
    const x = positions.filter((_, index) => index % 3 === 0)
    const z = positions.filter((_, index) => index % 3 === 2)
    const y = positions.filter((_, index) => index % 3 === 1)
    roofs.push([Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z), Math.max(...y), 0, 0, 0])
  }
  return roofs
}

export function environment3D(meshes: readonly BuiltMesh3D[], settings: VintageSettings3D) {
  const walls = shellWalls3D(meshes)
  const roofs =
    settings.sectors
      ?.filter((sector) => sector.use !== 'outside')
      .map(({ loop2D, ceiling }) => {
        const x = loop2D.map((point) => point[0]),
          z = loop2D.map((point) => point[1])
        return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z), ceiling, 0, 0, 0]
      }) ?? shellRoofs3D(meshes)
  const xs = walls.flatMap((wall) => [wall[0], wall[2]]),
    zs = walls.flatMap((wall) => [wall[1], wall[3]])
  const left = Math.min(...xs, 0),
    top = Math.min(...zs, 0)
  const step = Math.max(2, (Math.max(...xs, 0) - left) / 32, (Math.max(...zs, 0) - top) / 32)
  const cell = (value: number, origin: number) => clamp(Math.floor((value - origin) / step), 0, 31)
  const columns = cell(Math.max(...xs, 0), left) + 1,
    rows = cell(Math.max(...zs, 0), top) + 1
  const cells = Array.from({ length: columns * rows }, () => [] as number[])
  for (const [index, [x, z, u, v]] of walls.entries()) {
    for (let row = cell(Math.min(z, v), top); row <= cell(Math.max(z, v), top); row++)
      for (let column = cell(Math.min(x, u), left); column <= cell(Math.max(x, u), left); column++)
        cells[row * columns + column]!.push(index)
  }
  const first = 2 + cells.length
  const references = first + 2 * walls.length
  // Texel offsets address two header texels, cell ranges, wall pairs, four references
  // per texel, then shelter and door pairs. Only the final door list can move.
  const data = [left, top, 1 / step, columns, rows, 0, roofs.length, 0]
  let offset = references
  for (const entries of cells) {
    data.push(offset, entries.length, 0, 0)
    offset += Math.ceil(entries.length / 4)
  }
  for (const wall of walls) data.push(...wall)
  for (const entries of cells) {
    for (const index of entries) data.push(first + index * 2)
    while (data.length % 4) data.push(0)
  }
  data[environmentHeader.y] = data.length / 4
  for (const roof of roofs) data.push(...roof)
  const doorStart = data.length
  const lifetime: Lifetime3D = new Set()
  let texture: { offsets: Float32Array<ArrayBuffer>; width: number; immutable: boolean } | undefined
  return () => {
    const doors = settings.doors?.() ?? []
    if (!walls.length && !roofs.length && !doors.length) return undefined
    const size = doorStart + doors.length * 8
    if (!texture || texture.offsets.length < size) {
      const width = Math.min(size / 4, 256)
      dispose3D(lifetime)
      texture = own3D(lifetime, {
        width,
        immutable: !settings.doors,
        offsets: new Float32Array(Math.ceil(size / (4 * width)) * 4 * width),
      })
      own3D(lifetime, texture.offsets)
      texture.offsets.set(data)
    }
    if (settings.doors) texture.immutable = false
    texture.offsets[environmentHeader.w] = doors.length
    for (const [index, { min3D, max3D }] of doors.entries())
      texture.offsets.set([min3D.x, min3D.y, min3D.z, 0, max3D.x, max3D.y, max3D.z, 0], doorStart + index * 8)
    return texture
  }
}
