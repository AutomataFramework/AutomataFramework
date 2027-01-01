import type { ShaderSource } from '@automataframework/core/render'
import { lightLimit } from '../shared/lamps.ts'

type Builder = Pick<ShaderSource, 'features' | 'inputs' | 'build'>
type Mode = 'RETRO' | 'PHYSICAL'
type Modes = Partial<Record<Mode, Builder>>
type Kind = 'scene' | 'decal' | 'pond' | 'mesh' | 'splat' | 'sprite' | 'rain'

function forward(name: Kind) {
  const modes: Modes = {}
  const features: string[] = name === 'scene' ? ['CORNER_OCCLUSION'] : []
  const inputs: ShaderSource['inputs'][number][] = []
  const source: ShaderSource = {
    name: 'forward ' + name,
    features,
    parameters: name === 'decal' || name === 'rain' ? [] : lightLimit,
    get inputs() {
      return inputs
    },
    build(context) {
      const selected = context.choice.features
      const retro = selected.includes('RETRO')
      const physical = selected.includes('PHYSICAL')
      const builder = retro ? modes.RETRO : modes.PHYSICAL
      if (retro === physical || !builder || (selected.includes('PAINTED') && !retro))
        throw Error('Expected one supported shading mode for ' + name)
      const result = builder.build(context)
      if (retro && selected.includes('DEPTH_ONLY') && selected.includes('SHADOW_ATLAS'))
        return { ...result, polygonOffset: { factor: 1, units: 1 } }
      return result
    },
  }
  return {
    source,
    modes,
    link(mode: Mode, builder: Builder) {
      Object.defineProperty(modes, mode, { value: builder })
      features.push(mode, ...builder.features.filter((flag) => !features.includes(flag)))
      if (!features.includes('SUN_OFF')) features.push('SUN_MAP', 'SUN_OFF', 'NO_SHADOWS', 'SHADOW_ATLAS')
      if (mode === 'RETRO') {
        features.push('FILM_LINEAR', 'FILM_VELOCITY', 'FILM_NORMAL', 'SUN_SHARE')
        for (const matrix of ['currentView', 'priorView'])
          inputs.push({ name: matrix, type: 'mat4', feature: 'FILM_VELOCITY' })
      } else features.push('SCREEN_NORMAL')
      inputs.push(...builder.inputs.map((input) => ({ ...input, mode })))
    },
  }
}

// Each renderer links its own TSL code once. A single-mode game never imports the other builders.
const family = {
  scene: forward('scene'),
  decal: forward('decal'),
  pond: forward('pond'),
  mesh: forward('mesh'),
  splat: forward('splat'),
  sprite: forward('sprite'),
  rain: forward('rain'),
}
export function link(mode: Mode, programs: Partial<Record<Kind, Builder>>) {
  for (const name of Object.keys(programs) as Kind[]) family[name].link(mode, programs[name]!)
}
export function flags(kind: Kind, mode: Mode) {
  return family[kind].modes[mode]?.features
}

export const scene: ShaderSource = family.scene.source
export const decal: ShaderSource = family.decal.source
export const pond: ShaderSource = family.pond.source
export const mesh: ShaderSource = family.mesh.source
export const splat: ShaderSource = family.splat.source
export const sprite: ShaderSource = family.sprite.source
export const rain: ShaderSource = family.rain.source
