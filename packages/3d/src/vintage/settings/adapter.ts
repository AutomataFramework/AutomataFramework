import type { PlaceLamp3D } from '../../stage/pipeline.ts'
import { filters3D, type LookSettings3D, type RetroLook3D } from '../../index.ts'
import { vintageDefaults3D, type VintageSettings3D } from './settings.ts'
type Options = Partial<Omit<VintageSettings3D, Exclude<keyof RetroLook3D, 'textures'> | 'atmosphere'>> & {
  palette?: VintageSettings3D['textures']
}
export function adapter3D(initial: Options) {
  const settings = { ...vintageDefaults3D }
  const options = { ...initial }
  let palette = false
  function update(changes: Options) {
    Object.assign(options, changes)
    Object.assign(settings, changes)
    if ('textures' in changes || 'palette' in changes)
      settings.textures = palette ? { ...options.textures, ...options.palette } : (options.textures ?? {})
  }
  update(initial)
  function configure(value: LookSettings3D) {
    if (value.lighting !== 'retro') throw Error('Vintage needs retro lighting.')
    const { mood, edges, hybridScreen, bloom, lessMotion, textureFilter, filter, grade, textures } = value
    Object.assign(settings, {
      atmosphere: mood,
      edges,
      hybridScreen,
      bloom,
      lessMotion,
      textureFilter,
      grade: { ...filters3D[filter], ...grade },
    })
    if (palette !== (textures === 'palette')) {
      palette = textures === 'palette'
      update({ textures: options.textures ?? {} })
    }
  }
  function contacts(pools: NonNullable<VintageSettings3D['contactPools']>) {
    settings.contactPools = options.contactPools?.length ? [...options.contactPools, ...pools] : pools
  }
  return {
    settings,
    prepareLights(place: PlaceLamp3D) {
      if (options.pointLights) settings.pointLights = options.pointLights.map(place)
    },
    contacts,
    update,
    configure,
    lighting: 'retro' as const,
    suppressShake: () => !!settings.lessMotion,
  }
}
