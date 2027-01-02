import type { GpuTexture, RenderOwner } from '@automataframework/core/render'
import { floatTargets } from '../appearance/later/passes.ts'
import { attachment } from '../geometry/attachment.ts'
import { backends, pictures, type Settings, type EnvironmentMap } from './loaders.ts'

export { bindReflections } from '../reflections/probes/bind.ts'

/** A filtered light probe, or a tone-compressed panorama on devices without float targets. */
export type FilteredEnvironment = { picture: GpuTexture; lowered: boolean; manual: boolean; destroy(): void }
const active = attachment<RenderOwner, { map: EnvironmentMap; light: FilteredEnvironment }>()

/** Filters a float map for image-based light. Runs on load and on a swap, never each frame.
 * @param owner - Renderer that owns the filtered texture.
 * @param map - Panorama decoded by the asset server.
 */
export function filterEnvironment(owner: RenderOwner, map: EnvironmentMap): FilteredEnvironment {
  const last = active.get(owner)
  if (last?.map === map) return last.light
  const { api, features } = owner.gpu
  const lowered = !floatTargets(owner.gpu)
  const linear = features.has('OES_texture_float_linear') || features.has('OES_texture_half_float_linear')
  const manual = !lowered && api === 'webgl2' && !linear
  const { compress, prefilter } = backends.get(map)!
  const picture = lowered ? compress(owner, map.texture) : prefilter(owner, map.texture, manual)
  last?.light.destroy()
  const release = picture.destroy
  function destroy() {
    if (active.get(owner)?.light !== light) return
    active.delete(owner)
    map.texture.removeEventListener('dispose', destroy)
    release()
  }
  picture.destroy = destroy
  const light = { picture, lowered, manual, destroy }
  active.set(owner, { map, light })
  map.texture.addEventListener('dispose', destroy)
  return light
}

function binding(owner: RenderOwner, settings?: Settings) {
  if (!settings) {
    active.get(owner)?.light.destroy()
    return
  }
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
