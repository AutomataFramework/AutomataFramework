import { shadowSource } from '../../shadows/soft/filter.ts'
import { linearForward } from '../passes/forward.ts'
import type { RenderOwner, ShaderSource } from '@automataframework/core/render'
import type { Scene } from 'three/webgpu'
import type { Steps } from './post.ts'
import type { PassSettings } from '../../appearance/types.ts'
import { physicalWater } from '../../shaders/water/surface.ts'
import { shadowFlags } from '../shadows/atlas.ts'

/** Defines a water surface and its bounds. */
export type Water = {
  bounds: [number, number, number, number]
  height: number
  flow?: [number, number]
  depth?: number
}

type WaterView = {
  film: Float32Array
  lights: Float32Array
  transparent?: Scene
  fogShader?: (source: ShaderSource) => ShaderSource
  sky?: ReturnType<RenderOwner['texture']> | undefined
}
export function waterStage(nodes: Steps['nodes'], settings: PassSettings, view: WaterView) {
  return function waterPass(add: Steps['add'], image: string) {
    const { film, lights } = view
    const choice = waterChoice(settings)
    if (view.sky) choice.features.push('RETRO_WATER')
    const source = view.fogShader?.(physicalWater) ?? physicalWater
    const water = add({
      name: 'clear-and-water',
      source: settings.softShadows ? shadowSource(source, choice.features) : source,
      output: 'water',
      inputs: {
        image,
        film,
        lights,
        depth: 'depth',
        ...(settings.shadowCascades && { shadows: view.sky ? 'shadow' : 'shadows' }),
        ...(view.sky && { sky: view.sky }),
      },
      choice,
    })
    const shade = water.build
    const copy = image
    nodes[nodes.length - 1] = {
      ...water,
      after: ['colour-copy'],
      writes: [copy, 'water'],
      build(context) {
        const overlay = context.scene({
          name: 'clear',
          ...(view.transparent && { scene: view.transparent }),
          colour: copy,
          draws: 'clear',
        })
        return { ...shade(context), [copy]: overlay[copy]! }
      },
    }
    return 'water'
  }
}

export function waterChoice(settings: PassSettings) {
  const features = settings.caustics ? ['CAUSTICS'] : []
  if (!linearForward(settings)) features.push('DISPLAY')
  features.push(...shadowFlags(settings, settings.shadowCascades))
  return {
    features,
    parameters: { lights: settings.lights, waves: settings.waves },
  }
}
