import { retroFogLights } from '../../fog/retro.ts'
import { skyNodes } from '../../sky/sky-node.ts'
import { cloudLayer, cloudNode } from '../../clouds/layer.ts'
import { environmentSky } from '../../clouds/environment.ts'
import { sunlight3D, type Sun } from '../../sky/sun.ts'
import { atmosphere, prepareFog, type FogView } from '../../fog/node.ts'
import type { RenderOwner } from '@automataframework/core/render'
import type { SkyLook } from '../../sky/tables.ts'
import type { PassSettings, Atmosphere } from '../../appearance/types.ts'
import type { RenderNode } from '../types.ts'
import { retroLightLength } from '../../shaders/retro/light/layout.ts'
import { filmLength, floatsPerRow } from '../../shaders/shared/layout.ts'

export function retroAtmosphere(
  owner: RenderOwner,
  passes: PassSettings | undefined,
  linear: boolean,
  outputs: string[],
  orthographic: boolean,
  current: () => SkyLook,
  sun: () => Sun | undefined,
  readFog: () => Atmosphere['fog'],
) {
  const readSun = () => sunlight3D(sun())
  const sky =
    passes?.sky === 'scattering' ? environmentSky(owner, passes, linear, outputs, readSun, current) : undefined
  const layer = !sky && passes && passes.clouds !== 'off' ? cloudLayer(owner, passes.clouds) : undefined
  const fog: FogView | undefined =
    passes?.fogModel === 'height'
      ? {
          retro: true,
          tier: current().level,
          orthographic,
          fog: readFog,
          film: new Float32Array(filmLength * floatsPerRow),
          lights: new Float32Array(retroLightLength * floatsPerRow),
        }
      : undefined
  const prepared = passes && fog ? prepareFog(owner, passes, fog) : undefined

  return {
    sky,
    clouds: layer ?? sky?.scattering?.clouds,
    fog,
    grid: prepared?.grid,
    insert(nodes: RenderNode[]) {
      const skies = sky?.scattering ? skyNodes(owner, sky.scattering) : layer && [cloudNode(layer, current, readSun)]
      if (passes && fog) atmosphere(owner, passes, fog, nodes, prepared, retroFogLights, skies)
      else if (skies) nodes.unshift(...skies)
    },
  }
}
