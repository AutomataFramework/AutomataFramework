import { atmosphere, prepareFog, type FogView } from '../../fog/node.ts'
import { physicalFogLights } from '../../fog/physical.ts'
import { skyNodes, type SkyView } from '../../sky/sky-node.ts'
import { lightRows } from '../../shaders/physical/frame/layout.ts'
import { physicalWater } from '../../shaders/water/surface.ts'
import { linearForward } from '../passes/forward.ts'
import { lightingNodes } from './lighting/lighting.ts'
import type { PassSettings } from '../../appearance/types.ts'
import type { RenderOwner } from '@automataframework/core/render'
import { postStages, type Steps } from './post.ts'
type View = Parameters<typeof lightingNodes>[2] & FogView & SkyView & Pick<Steps['view'], 'screen'>
export function filmStages(owner: RenderOwner, settings: PassSettings, view: View, library = false, shadowScale = 1) {
  const extra = linearForward(settings)
  const prepared = prepareFog(owner, settings, view)
  const nodes = lightingNodes(owner, { ...settings, extra }, view, shadowScale)
  atmosphere(
    owner,
    settings,
    view,
    nodes,
    prepared,
    physicalFogLights,
    view.scattering && skyNodes(owner, view.scattering),
  )
  const post = { ...view }
  if (settings.volumetricFog !== 'froxel') delete post.fogShader
  return postStages(
    owner,
    settings,
    {
      ...post,
      sun: view.lights.subarray(lightRows.sun.x, lightRows.sun.x + 4),
      linear: extra,
      water: waterPass,
    },
    nodes,
    library,
  )
  function waterPass(add: Steps['add'], image: string) {
    const { film, lights } = view
    const water = add({
      name: 'clear-and-water',
      source: view.fogShader?.(physicalWater) ?? physicalWater,
      output: 'water',
      inputs: { image, film, lights, depth: 'depth', shadows: 'shadows' },
      choice: waterChoice(settings),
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
  if (settings.post === 'screen') features.push('DISPLAY')
  return {
    features,
    parameters: { lights: settings.lights, waves: settings.waves },
  }
}
