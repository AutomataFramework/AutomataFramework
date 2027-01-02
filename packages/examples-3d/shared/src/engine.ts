import type { Stage3D } from '@automataframework/3d'
import { vintageHighPixel } from '@automataframework/3d/look'
import type { LookSettings } from '@automataframework/3d/scene'
import { wasPressed, type Simulation } from '@automataframework/core'

const toggle = [false, true] as const
const choices = {
  lighting: ['retro', 'physical', 'painted'],
  post: ['screen', 'film'],
  sky: ['gradient', 'scattering'],
  fog: ['distance', 'height', 'froxel'],
  clouds: ['off', 'layer', 'volume'],
  sunShadow: ['off', 'map', 'cascades'],
  localShadows: [0, 2],
  refraction: toggle,
  vertexSnap: [0, 120],
  affineWarp: [0, 0.5],
  ditherFades: toggle,
  palette: toggle,
  gridLines: [0, 240],
  contactShadows: [0, 4],
  antiAliasing: ['off', 'fast', 'temporal', 'edges'],
  ambientOcclusion: ['off', 'half'],
  edges: toggle,
  bloom: [0, 2],
} as const

type Switch = keyof typeof choices
const keys = Object.keys(choices) as Switch[]
function selected(look: LookSettings, key: Switch) {
  const passes = look.passes.high
  if (key === 'fog') return passes.volumetricFog === 'froxel' ? 'froxel' : passes.fogModel
  if (key === 'palette') return look.textures === 'palette'
  if (key === 'vertexSnap' || key === 'gridLines' || key === 'affineWarp') return look[key] ?? 0
  if (key === 'lighting' || key === 'edges' || key === 'ditherFades') return look[key] ?? false
  return passes[key]
}

function set(look: LookSettings, key: Switch, value: string | number | boolean) {
  if (key === 'palette') {
    look.textures = value ? 'palette' : 'source'
    const filters = look.filters.filter(({ name }) => name !== 'pixel' && name !== 'paletteSnap')
    // The pixel stage opens the stock palette for both shading pipelines.
    const palette = vintageHighPixel.filters.filter(({ name }) => name === 'pixel' || name === 'paletteSnap')
    look.filters = value ? [...filters, ...palette] : filters
  } else if (key !== 'fog' && !Object.hasOwn(look.passes.high, key)) {
    Object.assign(look, { [key]: value })
    return
  }
  for (const [tier, passes] of Object.entries(look.passes)) {
    if (key === 'fog') {
      passes.fogModel = value === 'distance' ? 'distance' : 'height'
      passes.volumetricFog = value === 'froxel' && tier !== 'low' ? 'froxel' : 'off'
    } else if (key === 'palette') passes.paletteTable = value ? 64 : 0
    else if (tier === 'low' && (key === 'clouds' || key === 'sky')) continue
    else if (tier === 'medium' && key === 'clouds' && value === 'volume') passes.clouds = 'layer'
    else Object.assign(passes, { [key]: value })
  }
}

export function engineControls(query: URLSearchParams) {
  const overrides = new Map<Switch, string | number | boolean>()
  for (const key of keys) {
    const raw = query.get(key)
    const value = choices[key].find(
      (choice) => String(choice) === raw || (typeof choice === 'boolean' && String(Number(choice)) === raw),
    )
    if (value !== undefined) overrides.set(key, value)
  }
  let index = 0
  function apply(stage: Stage3D) {
    if (!overrides.size || stage.look3D().lighting === 'plain') return
    const look = structuredClone(stage.look3D())
    for (const [key, value] of overrides) set(look, key, value)
    stage.setLook3D(look)
    if (overrides.get('clouds') === 'volume') stage.quality(3)
    else if (
      stage.quality3D() === 1 &&
      (overrides.get('sky') === 'scattering' ||
        overrides.get('fog') === 'froxel' ||
        overrides.get('clouds') === 'layer')
    )
      stage.quality(2)
  }
  function cycle(stage: Stage3D, key: Switch) {
    index = keys.indexOf(key)
    const values: readonly (string | number | boolean)[] = choices[key]
    const current = selected(stage.look3D(), key)
    overrides.set(key, values[(values.indexOf(current) + 1) % values.length]!)
    apply(stage)
  }
  return {
    apply,
    cycle,
    tick(stage: Stage3D, simulation: Simulation, next: string, change: string) {
      if (wasPressed(simulation, next)) index = (index + 1) % keys.length
      if (wasPressed(simulation, change)) cycle(stage, keys[index]!)
    },
    status(stage: Stage3D) {
      const key = keys[index]!
      const value = selected(stage.look3D(), key)
      return { option: 'option_' + key, setting: 'value_' + String(value).replace('.', '_') }
    },
  }
}
