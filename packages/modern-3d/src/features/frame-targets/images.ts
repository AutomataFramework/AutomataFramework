import { figureTextureCache3D, type TextureSource3D } from '@automataframework/3d'
import type { Pixels3D, Resources3D } from '../frame-targets/resources.ts'
export const normal3D = { width: 1, height: 1, bytes: new Uint8Array([128, 128, 255, 255]) }
declare const GPUTextureUsage: Record<'COPY_DST' | 'TEXTURE_BINDING', number>
const mipCount = (width: number, height: number) => Math.floor(Math.log2(Math.max(width, height))) + 1
function memory(width: number, height: number) {
  let bytes = 0
  for (let levels = mipCount(width, height); levels > 0; levels--) {
    bytes += width * height * 4
    width = Math.max(1, width >> 1)
    height = Math.max(1, height >> 1)
  }
  return bytes
}
function mip3D(source: TextureSource3D) {
  const width = Math.max(1, source.width >> 1),
    height = Math.max(1, source.height >> 1)
  const bytes = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const left = Math.floor((x * source.width) / width),
        right = Math.floor(((x + 1) * source.width) / width)
      const top = Math.floor((y * source.height) / height),
        bottom = Math.floor(((y + 1) * source.height) / height)
      for (let channel = 0; channel < 4; channel++) {
        let sum = 0
        for (let row = top; row < bottom; row++)
          for (let col = left; col < right; col++) sum += source.bytes[(row * source.width + col) * 4 + channel]!
        bytes[(y * width + x) * 4 + channel] = Math.round(sum / ((right - left) * (bottom - top)))
      }
    }
  return { width, height, bytes }
}
export function glImages3D(gl: WebGL2RenderingContext, resources: Resources3D) {
  const cache = figureTextureCache3D<WebGLTexture>()
  return (source: Pixels3D, unit: number, nearest = false) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    const target = gl.TEXTURE_2D
    const cached = cache.get(source)
    const cloth = 'offsets' in source
    const texture =
      cached ??
      resources.keep(
        gl.createTexture(),
        cloth ? source.offsets.byteLength : memory(source.width, source.height),
        (value) => gl.deleteTexture(value),
        source,
      )
    gl.bindTexture(target, texture)
    const min = nearest ? gl.NEAREST_MIPMAP_NEAREST : gl.LINEAR_MIPMAP_LINEAR
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, cloth || nearest ? gl.NEAREST : gl.LINEAR)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, cloth ? gl.NEAREST : min)
    if (!cached) {
      cache.set(source, texture)
      if (!cloth) {
        gl.texParameteri(target, gl.TEXTURE_WRAP_S, source.wrapS ?? gl.REPEAT)
        gl.texParameteri(target, gl.TEXTURE_WRAP_T, source.wrapT ?? gl.REPEAT)
        let level = source
        for (let index = 0; ; index++) {
          const { width, height, bytes } = level
          gl.texImage2D(target, index, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
          if (width === 1 && height === 1) break
          level = mip3D(level)
        }
      } else gl.texStorage2D(target, 1, gl.RGBA32F, source.offsets.length / 4, 1)
    }
    if (cloth && cache.changed(source))
      gl.texSubImage2D(target, 0, 0, 0, source.offsets.length / 4, 1, gl.RGBA, gl.FLOAT, source.offsets)
  }
}
export function gpuImages3D(device: GPUDevice, resources: Resources3D) {
  const cache = figureTextureCache3D<GPUTexture>()
  return (source: Pixels3D) => {
    const cloth = 'offsets' in source
    const [width, height] = cloth ? ([source.offsets.length / 4, 1] as const) : ([source.width, source.height] as const)
    let texture = cache.get(source)
    if (!texture) {
      const mipLevelCount = cloth ? 1 : mipCount(width, height)
      texture = resources.keep(
        device.createTexture({
          size: [width, height],
          format: cloth ? 'rgba32float' : 'rgba8unorm',
          mipLevelCount,
          usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
        }),
        cloth ? source.offsets.byteLength : memory(width, height),
        (value) => value.destroy(),
        source,
      )
      cache.set(source, texture)
      if (!cloth) {
        let level = source
        for (let mipLevel = 0; mipLevel < mipLevelCount; mipLevel++) {
          device.queue.writeTexture({ texture, mipLevel }, level.bytes, { bytesPerRow: level.width * 4 }, [
            level.width,
            level.height,
          ])
          if (mipLevel + 1 < mipLevelCount) level = mip3D(level)
        }
      }
    }
    if (cloth && cache.changed(source)) device.queue.writeTexture({ texture }, source.offsets, {}, [width, 1])
    return texture.createView()
  }
}
const wrap = (mode?: number) => (mode === 33071 ? 'clamp-to-edge' : mode === 33648 ? 'mirror-repeat' : 'repeat')
export function gpuSampler3D(device: GPUDevice) {
  const samplers = new Map<number, GPUSampler>()
  return (source: TextureSource3D, nearest: boolean) => {
    const filter = nearest ? 'nearest' : 'linear'
    const key = (filter === 'nearest' ? -1 : 1) * ((source.wrapS ?? 10497) * 65536 + (source.wrapT ?? 10497))
    if (!samplers.has(key))
      samplers.set(
        key,
        device.createSampler({
          addressModeU: wrap(source.wrapS),
          addressModeV: wrap(source.wrapT),
          magFilter: filter,
          minFilter: filter,
          mipmapFilter: filter,
        }),
      )
    return samplers.get(key)!
  }
}
