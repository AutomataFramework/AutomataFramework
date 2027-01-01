import type { RenderOwner } from '@automataframework/core/render'
import { length3D } from '@automataframework/core'
import { attachment } from '../../geometry/attachment.ts'
type Sun = { x: number; y: number; z: number; ambient: number; power: number; colour: readonly number[] }
// Broaden the solar aureole with the reflection cone, preserving its integrated power.
export function sky3D(sun: Sun, x: number, y: number, z: number, roughness: number) {
  const spread = roughness ** 4
  const height = y / (1 + 4 * spread)
  const horizon = Math.exp(-Math.abs(height) * 5) / (1 + 2 * spread)
  const above = 0.5 + 0.5 * Math.tanh(height / (0.04 + roughness * roughness))
  const width = 0.003 + spread
  const glow = (0.008 / width) * Math.exp((x * sun.x + y * sun.y + z * sun.z - 1) / width) * sun.power
  const zenith = sun.power < 0.1 ? [0.19, 0.38, 0.76] : [0.34, 0.4, 0.5]
  return [0.08, 0.065, 0.052].map(
    (ground, i) => (ground + above * (zenith[i]! - ground) + horizon * 0.42) * sun.ambient + glow * sun.colour[i]!,
  )
}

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

type Resource = ReturnType<typeof createCube> & { users: number }
const resources = attachment<RenderOwner['targets'], Map<number, Resource>>()

export function skyCube(owner: RenderOwner, size: number) {
  const { targets } = owner
  const active = resources.get(targets) ?? new Map<number, Resource>()
  const cube = active.get(size) ?? { ...createCube(owner, size), users: 0 }
  resources.set(targets, active)
  active.set(size, cube)
  cube.users++
  let released = false
  return {
    sky: cube.sky,
    upload: cube.upload,
    destroy() {
      if (released) return
      released = true
      if (--cube.users) return
      active.delete(size)
      if (!active.size) resources.delete(targets)
      cube.sky.destroy()
    },
  }
}

function createCube(owner: RenderOwner, skyCubeSize: number) {
  const cube = skyCubes3D({})
  const sky = owner.texture('sky', {
    width: skyCubeSize,
    height: skyCubeSize,
    shape: 'cube',
    format: 'rgba8unorm',
    filter: 'linear',
    mipLevels: Math.log2(skyCubeSize) + 1,
    use: ['read'],
  })
  let previousGradient: ReturnType<typeof cube> | undefined
  function upload(sun: Sun, target = sky, sample?: Parameters<typeof cube>[2]) {
    const gradient = cube(skyCubeSize, sun, sample)
    if (target !== sky) {
      if (gradient === previousGradient) return
      previousGradient = gradient
    }
    for (const { pixels, face, level } of gradient.faces)
      if (target === sky || level === 0) target.write(pixels, { layer: face, mipLevel: level })
  }
  return { sky, upload }
}
