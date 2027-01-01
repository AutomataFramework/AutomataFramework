import type { GpuTexture, RenderOwner } from '@automataframework/core/render'
import { DataUtils, NearestFilter, NearestMipmapNearestFilter, PMREMGenerator } from 'three/webgpu'
import { floatTargets } from '../appearance/later/passes.ts'
import { attachment } from '../geometry/attachment.ts'
import { pictures, type Settings, type EnvironmentMap } from './loaders.ts'

/** A filtered light probe, or a tone-compressed panorama on devices without float targets. */
export type FilteredEnvironment = {
  picture: GpuTexture
  lowered: boolean
  manual: boolean
  destroy(): void
}
const active = attachment<RenderOwner, { map: EnvironmentMap; light: FilteredEnvironment }>()

function compress(owner: RenderOwner, { texture, width, height }: EnvironmentMap) {
  const picture = owner.texture('environment', {
    width,
    height,
    format: 'rgba8unorm',
    filter: 'linear',
    wrapS: 'repeat',
    use: ['read'],
  })
  const pixels = Uint8Array.from(texture.image.data as Uint16Array, (word, i) => {
    if (i % 4 === 3) return 255
    const value = Math.max(0, DataUtils.fromHalfFloat(word))
    return Math.round((255 * value) / (1 + value))
  })
  picture.write(pixels)
  return picture
}

function prefilter(owner: RenderOwner, map: EnvironmentMap, manual: boolean): GpuTexture {
  const generator = new PMREMGenerator(owner.renderer)
  try {
    const target = generator.fromEquirectangular(map.texture)
    const { texture, width, height } = target
    if (manual) {
      texture.magFilter = NearestFilter
      texture.minFilter = NearestMipmapNearestFilter
    }
    return {
      name: 'environment',
      texture,
      description: {
        width,
        height,
        shape: 'cube',
        format: 'rgba16float',
        mipLevels: texture.mipmaps.length,
        use: ['read'],
        filter: manual ? 'nearest' : 'linear',
      },
      bytes: texture.mipmaps.reduce((sum, _, level) => sum + 48 * (width >> level) ** 2, 0),
      write() {
        throw Error('A filtered environment is read-only.')
      },
      destroy: () => target.dispose(),
    }
  } finally {
    generator.dispose()
  }
}

/** Filters a float map for image-based light. Runs on load and on a swap, never each frame. */
export function filterEnvironment(owner: RenderOwner, map: EnvironmentMap): FilteredEnvironment {
  const last = active.get(owner)
  if (last?.map === map) return last.light
  const { api, features } = owner.gpu
  const lowered = !floatTargets(owner.gpu)
  const manual =
    !lowered &&
    api === 'webgl2' &&
    !features.has('OES_texture_float_linear') &&
    !features.has('OES_texture_half_float_linear')
  const picture = lowered ? compress(owner, map) : prefilter(owner, map, manual)
  last?.light.destroy()
  function destroy() {
    if (active.get(owner)?.light !== light) return
    active.delete(owner)
    map.texture.removeEventListener('dispose', destroy)
    picture.destroy()
  }
  const light = { picture, lowered, manual, destroy }
  active.set(owner, { map, light })
  map.texture.addEventListener('dispose', destroy)
  return light
}

function binding(owner: RenderOwner, settings?: Settings) {
  if (!settings) return active.get(owner)?.light.destroy()
  const map = pictures.get(settings)
  if (!map) throw Error('Missing environment: ' + settings.map)
  const { picture, lowered, manual } = filterEnvironment(owner, map)
  const angle = ((settings.turn ?? 0) * Math.PI) / 180
  const level = lowered ? Number(map.texture.flipY) : picture.description.mipLevels! - 1
  const probe = [Math.cos(angle), Math.sin(angle), settings.strength ?? 1, level]
  return {
    features: ['IBL', lowered ? 'PANORAMA' : 'PROBE', ...(manual ? ['MANUAL_PROBE'] : [])],
    inputs: { probe, [lowered ? 'panorama' : 'irradiance']: picture },
  }
}

export function environmentLight(owner: RenderOwner) {
  let last: Settings | undefined
  let previous: FilteredEnvironment | undefined
  let light: ReturnType<typeof binding>
  return (settings?: Settings) => {
    if (settings !== last || previous !== active.get(owner)?.light) {
      light = binding(owner, settings)
      previous = active.get(owner)?.light
      last = settings
    }
    return light
  }
}
