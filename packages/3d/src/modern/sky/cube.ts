import { length3D } from '@automataframework/core'
import type { Resources3D } from '../frame/resources.ts'
import { sky3D, type sunlight3D } from './sky.ts'
type Sun = ReturnType<typeof sunlight3D>
type Cube = ReturnType<typeof generate>
const cubes = Symbol('sky cubes')
/** Keeps CPU pixels with a look's settings across look switches. Only the active cube owns a GPU texture. */
export function skyCubes3D(owner: { [cubes]?: Map<string, Cube> }) {
  const skies = (owner[cubes] ??= new Map())
  return function environment3D(size: number, sun: Sun) {
    const key = [size, sun.x, sun.y, sun.z, sun.ambient, sun.power, ...sun.colour].join(',')
    const cube = skies.get(key) ?? generate(size, sun)
    skies.delete(key)
    skies.set(key, cube)
    // Five moods at the three supported resolutions, bounded for animated suns too.
    if (skies.size > 15) skies.delete(skies.keys().next().value!)
    return cube
  }
}
function generate(size: number, sun: Sun) {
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
export function gpuSky3D(device: GPUDevice, resources: Resources3D, size: number, sun: Sun, settings: object) {
  const environment3D = skyCubes3D(settings)
  const { faces, bytes, levels } = environment3D(size, sun)
  const texture = resources.keep(
    device.createTexture({
      format: 'rgba8unorm',
      size: [size, size, 6],
      mipLevelCount: levels,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }),
    bytes,
    (value) => value.destroy(),
  )
  function upload(images: typeof faces) {
    for (const { face, width, level, pixels } of images)
      device.queue.writeTexture(
        { texture, mipLevel: level, origin: [0, 0, face] },
        pixels,
        { bytesPerRow: width * 4 },
        [width, width],
      )
  }
  upload(faces)
  return {
    view: texture.createView({ dimension: 'cube' }),
    update: (next: Sun) => upload(environment3D(size, next).faces),
  }
}
export function glSky3D(gl: WebGL2RenderingContext, resources: Resources3D, sun: Sun, settings: object) {
  const environment3D = skyCubes3D(settings)
  const { faces, bytes, levels } = environment3D(64, sun)
  const texture = resources.keep(gl.createTexture(), bytes, (value) => gl.deleteTexture(value))
  gl.activeTexture(gl.TEXTURE5)
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture)
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP, levels, gl.RGBA8, 64, 64)
  function upload(images: typeof faces) {
    for (const { face, width, level, pixels } of images)
      gl.texSubImage2D(
        gl.TEXTURE_CUBE_MAP_POSITIVE_X + face,
        level,
        0,
        0,
        width,
        width,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels,
      )
  }
  upload(faces)
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  function update(next: Sun) {
    gl.activeTexture(gl.TEXTURE5)
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture)
    upload(environment3D(64, next).faces)
  }
  return { texture, update }
}
declare const GPUTextureUsage: Record<'TEXTURE_BINDING' | 'COPY_DST', number>
