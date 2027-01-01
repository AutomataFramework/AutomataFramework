import { atmosphere, prepareFog, type FogView } from '../../fog/node.ts'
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
type View = FogView & SkyView & Pick<Steps['view'], 'screen'>
export function filmStages(owner: RenderOwner, settings: PassSettings, view: View, library = false, shadowScale = 1) {
  settings = shadowSettings(settings, !!view.orthographic)
  const extra = linearForward(settings)
  const prepared = prepareFog(owner, settings, view)
  const nodes = lightingNodes(owner, { ...settings, extra }, view, shadowScale)
  atmosphere(owner, settings, view, nodes, prepared, view.scattering && skyNodes(owner, view.scattering))
  return postStages(
    owner,
    settings,
    {
      ...view,
      sun: view.lights.subarray(lightRows.sun.x, lightRows.sun.x + 4),
      linear: extra,
      water: waterStage(nodes, settings, view),
    },
    nodes,
    library,
  )
}
