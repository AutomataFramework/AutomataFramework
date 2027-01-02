import type { Stage3D } from '@automataframework/3d'
import type { LookOptions } from '@automataframework/3d/look'
import { wasPressed, type Simulation } from '@automataframework/core'

const switches = ['sky', 'fog', 'clouds', 'rain', 'wetness', 'buildup', 'crystals', 'spindrift', 'sheets'] as const
type Layer = (typeof switches)[number]

export function weatherStation(direct: boolean) {
  const layers: NonNullable<LookOptions['weatherLayers']> = {}
  const enabled: Record<Layer, boolean> = {
    sky: true,
    fog: true,
    clouds: true,
    rain: false,
    wetness: true,
    buildup: true,
    crystals: true,
    spindrift: true,
    sheets: true,
  }
  let active = direct
  let index = 0
  function apply(stage: Stage3D) {
    active = true
    const { sky, fog, clouds, ...effects } = enabled
    Object.assign(layers, effects)
    const passes = structuredClone(stage.look().passes)
    for (const tier of ['medium', 'high', 'ultra'] as const) {
      const level = passes[tier]
      level.sky = sky ? 'scattering' : 'gradient'
      level.volumetricFog = fog ? 'froxel' : 'off'
      level.clouds = !clouds ? 'off' : tier === 'medium' ? 'layer' : 'volume'
    }
    stage.setLook({ atmosphere: fog ? 'snowfall' : 'snowclear', passes, jitter: false })
  }
  function leave() {
    active = false
    for (const key of Object.keys(layers) as (keyof typeof layers)[]) delete layers[key]
  }
  return {
    layers,
    apply,
    leave,
    get active() {
      return active
    },
    tick(stage: Stage3D, simulation: Simulation) {
      if (wasPressed(simulation, 'mood')) index = (index + 1) % switches.length
      if (wasPressed(simulation, 'splat')) {
        const key = switches[index]!
        enabled[key] = !enabled[key]
        apply(stage)
      }
    },
    status() {
      const key = switches[index]!
      return { option: 'option_' + key, setting: 'value_' + enabled[key] }
    },
  }
}
