import { lampFrame, type LookLamp } from '../../light/lamps.ts'
import { retroSun } from './lights.ts'
import type { PlaceLamp3D } from '../../look-definition/definition.ts'
import type { FrameLook3D } from '../../look/adapter.ts'
import { retroDefaults, type RetroSettings } from './settings.ts'
type Options = Partial<
  Omit<
    RetroSettings,
    | 'grade'
    | 'atmosphere'
    | 'edges'
    | 'textureFilter'
    | 'bloom'
    | 'lessMotion'
    | 'gridLines'
    | 'lightKey'
    | 'ditherFades'
  >
> & {
  palette?: RetroSettings['textures']
}
export function adapter3D(initial: Options) {
  const settings: RetroSettings & { staged?: readonly LookLamp[] } = { ...retroDefaults }
  let current: FrameLook3D | undefined
  const frame = lampFrame('retro')
  const options = { ...initial }
  let palette = false
  let sun: RetroSettings['sun']
  let lamps: RetroSettings['pointLights']
  let shadows = true
  let limit = 32
  function update(changes: Options) {
    Object.assign(options, changes)
    Object.assign(settings, changes)
    if ('textures' in changes || 'palette' in changes)
      settings.textures = palette ? { ...options.textures, ...options.palette } : (options.textures ?? {})
  }
  update(initial)
  function configure(value: FrameLook3D) {
    current = value
    const { look, air, key, passes, grade, lessMotion } = value
    sun = options.sun ?? (air.sun && retroSun(air.sun, air.lightKey ?? ''))
    shadows = passes.shadowCascades > 0
    limit = passes.lights
    Object.assign(settings, {
      atmosphere: air,
      sun,
      lightKey: key,
      edges: look.edges,
      bloom: passes.bloom > 0,
      lessMotion,
      textureFilter: look.textureFilter,
      grade,
      gridLines: look.gridLines ?? 0,
      ditherFades: look.ditherFades ?? false,
    })
    if (palette === (look.textures === 'palette')) return
    palette = look.textures === 'palette'
    update({ textures: options.textures ?? {} })
  }
  function contacts(pools: NonNullable<RetroSettings['contactPools']>) {
    settings.contactPools = options.contactPools?.length ? [...options.contactPools, ...pools] : pools
  }
  return {
    settings,
    current: () => current,
    forView(value: FrameLook3D): RetroSettings {
      const view = adapter3D(options)
      view.configure(value)
      return view.settings
    },
    splatLod: () => settings.splatLod,
    lampFrame: frame,
    prepareLights(place: PlaceLamp3D) {
      frame.owned = options.pointLights?.length ?? 0
      if (options.pointLights) settings.pointLights = lamps = options.pointLights.map(place)
    },
    stageLights(lights: readonly import('../../materials/light.ts').Light[], cards: readonly LookLamp[]) {
      const sky = lights.find((light) => light.type === 'sun')
      settings.sun = sky ? retroSun(sky, settings.atmosphere.lightKey ?? '') : sun
      settings.shadows = shadows && sky?.shadow !== false
      settings.staged = frame.select(
        lights,
        cards,
        lamps ?? options.pointLights,
        limit,
        settings.time?.(),
        settings.lessMotion,
      )
    },
    contacts,
    update,
    configure,
    lighting: 'retro' as const,
    suppressShake: () => !!settings.lessMotion,
  }
}
