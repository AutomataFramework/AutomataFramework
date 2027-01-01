import type { GpuTexture, RenderOwner } from '@automataframework/core/render'
import { DataUtils, PMREMGenerator } from 'three/webgpu'
import type { DataTexture } from 'three/webgpu'
export { DataTexture, HalfFloatType, LinearFilter } from 'three/webgpu'
export function compress(owner: RenderOwner, texture: DataTexture) {
  const { width, height } = texture.image
  const sampling = { filter: 'linear', wrapS: 'repeat' } as const
  const picture = owner.texture('environment', { width, height, format: 'rgba8unorm', ...sampling, use: ['read'] })
  const pixels = Uint8Array.from(texture.image.data as Uint16Array, (word, i) => {
    if (i % 4 === 3) return 255
    const value = Math.max(0, DataUtils.fromHalfFloat(word))
    return Math.round((255 * value) / (1 + value))
  })
  picture.write(pixels)
  return picture
}

export function prefilter(owner: RenderOwner, panorama: DataTexture, manual: boolean): GpuTexture {
  const generator = new PMREMGenerator(owner.renderer)
  try {
    const target = generator.fromEquirectangular(panorama)
    const { texture, width, height } = target
    const description = {
      width,
      height,
      shape: 'cube',
      format: 'rgba16float',
      mipLevels: texture.mipmaps.length,
      use: ['read'],
      filter: manual ? 'nearest' : 'linear',
      renderTarget: target,
    } as const
    return owner.texture('environment', description)
  } finally {
    generator.dispose()
  }
}
