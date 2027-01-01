import { attachment } from '../geometry/attachment.ts'
import type { BuiltMesh } from './types.ts'

type Surface = Pick<BuiltMesh, 'positions'>
export const sectorMeshes = attachment<object, readonly Surface[]>()
const baked = attachment<readonly Surface[], ReturnType<typeof raster>>()

// Orthographic projection along -Y. Each texel keeps the highest triangle at its centre.
function raster(meshes: readonly Surface[], size: number) {
  let left = Infinity,
    near = Infinity,
    right = -Infinity,
    far = -Infinity
  for (const { positions } of meshes)
    for (let index = 0; index < positions.length; index += 3) {
      const x = positions[index]!,
        z = positions[index + 2]!
      left = Math.min(x, left)
      right = Math.max(x, right)
      near = Math.min(z, near)
      far = Math.max(z, far)
    }
  const scaleX = size / Math.max(right - left, 0.001)
  const scaleZ = size / Math.max(far - near, 0.001)
  const pixels = new Float32Array(size * size * 4).fill(-1e20)
  for (const { positions } of meshes) {
    const x = (offset: number) => (positions[offset]! - left) * scaleX - 0.5
    const z = (offset: number) => (positions[offset + 2]! - near) * scaleZ - 0.5
    for (let first = 0; first < positions.length; first += 9) {
      const ax = x(first),
        az = z(first),
        bx = x(first + 3),
        bz = z(first + 3),
        cx = x(first + 6),
        cz = z(first + 6)
      const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax)
      if (!area) continue
      for (let row = Math.ceil(Math.min(az, bz, cz)); row <= Math.max(az, bz, cz); row++)
        for (let column = Math.ceil(Math.min(ax, bx, cx)); column <= Math.max(ax, bx, cx); column++) {
          const u = ((column - ax) * (cz - az) - (row - az) * (cx - ax)) / area
          const v = ((row - az) * (bx - ax) - (column - ax) * (bz - az)) / area
          if (u < 0 || v < 0 || u + v > 1) continue
          const index = (row * size + column) * 4
          const height = positions[first + 1]! * (1 - u - v) + positions[first + 4]! * u + positions[first + 7]! * v
          pixels[index] = Math.max(pixels[index]!, height)
        }
    }
  }
  return { pixels, size, left, near, scaleX, scaleZ }
}

export function heightPicture(meshes: readonly Surface[]) {
  let picture = baked.get(meshes)
  if (!picture) {
    picture = raster(meshes, 512)
    baked.set(meshes, picture)
  }
  return picture
}
