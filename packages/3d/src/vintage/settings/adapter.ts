import { vintageLights } from './lights.ts'
import type { PlaceLamp3D } from '../../look-definition/definition.ts'
import type { FrameLook3D } from '../../look/adapter.ts'
import { vintageDefaults3D, type VintageSettings3D } from './settings.ts'
type Options = Partial<
  Omit<
    VintageSettings3D,
    | 'grade'
    | 'atmosphere'
    | 'edges'
    | 'hybridScreen'
    | 'textureFilter'
    | 'bloom'
    | 'lessMotion'
    | 'gridLines'
    | 'lightKey'
    | 'ditherFades'
  >
> & {
  palette?: VintageSettings3D['textures']
}
export function adapter3D(initial: Options) {
  const settings = { ...vintageDefaults3D }
  const options = { ...initial }
  let palette = false
  let sun: VintageSettings3D['sun']
  let lamps: VintageSettings3D['pointLights']
  let shadows = true
  let limit = 32
  function update(changes: Options) {
    Object.assign(options, changes)
    Object.assign(settings, changes)
    if ('textures' in changes || 'palette' in changes)
      settings.textures = palette ? { ...options.textures, ...options.palette } : (options.textures ?? {})
  }
  update(initial)
  function configure({ look, air, key, passes, grade, lessMotion }: FrameLook3D) {
    const { edges, hybridScreen = false, textureFilter, textures, gridLines = 0, ditherFades = false } = look
    sun = options.sun ?? (air.sun && vintageLights([air.sun], air.lightKey ?? '').sun)
    shadows = passes.shadowCascades > 0
    limit = passes.lights
    Object.assign(settings, {
      atmosphere: air,
      sun,
      lightKey: key,
      edges,
      hybridScreen,
      bloom: passes.bloom > 0,
      lessMotion,
      textureFilter,
      grade,
      gridLines,
      ditherFades,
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
      if (options.pointLights) settings.pointLights = lamps = options.pointLights.map(place)
    },
    stageLights(lights: readonly import('../../materials/light.ts').Light3D[]) {
      const scene = vintageLights(lights, settings.atmosphere.lightKey ?? '')
      settings.sun = scene.sun ?? sun
      settings.shadows = shadows && lights.find((light) => light.type === 'sun')?.shadow !== false
      settings.pointLights = [...(lamps ?? []), ...scene.pointLights].slice(0, limit)
    },
    contacts,
    update,
    configure,
    lighting: 'retro' as const,
    suppressShake: () => !!settings.lessMotion,
  }
}
