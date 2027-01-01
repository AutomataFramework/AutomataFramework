import { atmosphere, prepareFog, type FogView } from '../../fog/node.ts'
import { physicalFogLights } from '../../fog/grid/physical.ts'
import { skyNodes, type SkyView } from '../../sky/sky-node.ts'
import { lightRows } from '../../shaders/physical/frame/layout.ts'
import { shadowSettings } from '../shadows/atlas.ts'
import { waterStage } from './water.ts'
export { waterChoice } from './water.ts'
import { linearForward } from '../passes/forward.ts'
import { lightingNodes } from './lighting/lighting.ts'
import type { PassSettings } from '../../appearance/types.ts'
import type { RenderOwner } from '@automataframework/core/render'
import { postStages, type Steps } from './post.ts'
type View = Parameters<typeof lightingNodes>[2] & FogView & SkyView & Pick<Steps['view'], 'screen'>
export function filmStages(owner: RenderOwner, settings: PassSettings, view: View, library = false, shadowScale = 1) {
  settings = shadowSettings(settings, !!view.orthographic)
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
      water: waterStage(nodes, settings, view),
    },
    nodes,
    library,
  )
}
