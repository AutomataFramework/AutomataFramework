export { scatteringSky } from '../sky-node.ts'
import { length3D } from '@automataframework/core'
import { attachment } from '../../geometry/attachment.ts'
import { sky3D, type sunlight3D } from './sky.ts'
type Sun = ReturnType<typeof sunlight3D>
type Cube = ReturnType<typeof generate>
const cubes = attachment<object, Map<string, Cube>>()
/** Keeps CPU pixels with a look's settings across look switches. Only the active cube owns a GPU texture. */
export function skyCubes3D(owner: object) {
  let skies = cubes.get(owner)
  if (!skies) {
    skies = new Map()
    cubes.set(owner, skies)
  }
  return function environment(size: number, sun: Sun, sample?: Sample) {
    if (sample) return generate(size, sun, sample)
    const key = [size, sun.x, sun.y, sun.z, sun.ambient, sun.power, ...sun.colour].join(',')
    const cube = skies.get(key) ?? generate(size, sun)
    skies.delete(key)
    skies.set(key, cube)
    // Five moods at the three supported resolutions, bounded for animated suns too.
    if (skies.size > 15) skies.delete(skies.keys().next().value!)
    return cube
  }
}
type Sample = (x: number, y: number, z: number) => number
function generate(size: number, sun: Sun, sample?: Sample) {
  const levels = 1 + Math.log2(size)
  let bytes = 0
  const faces = []
  for (let level = 0; level < levels; level++) {
    const width = size >> level
    for (let face = 0; face < 6; face++) {
      const pixels = new Uint8Array(width * width * 4)
      bytes += pixels.byteLength
      for (let row = 0; row < width; row++)
        for (let column = 0; column < width; column++) {
          const u = ((column + 0.5) * 2) / width - 1,
            v = ((row + 0.5) * 2) / width - 1
          const length = length3D({ x: u, y: v, z: 1 })
          const [x, y, z] = [
            [1, -v, -u],
            [-1, -v, u],
            [u, 1, v],
            [u, -1, -v],
            [u, -v, 1],
            [-u, -v, -1],
          ][face]!
          const rgb = sky3D(sun, x! / length, y! / length, z! / length, level / (levels - 1))
          const alpha = sample?.(x! / length, y! / length, z! / length) ?? 0
          if (alpha) for (let i = 0; i < 3; i++) rgb[i] = rgb[i]! * (1 - alpha) + alpha
          pixels.set(
            [...rgb.map((value) => Math.min(255, Math.round(Math.sqrt(value / 4) * 255))), 255],
            4 * (row * width + column),
          )
        }
      faces.push({ face, width, level, pixels })
    }
  }
  return { faces, bytes, levels }
}
