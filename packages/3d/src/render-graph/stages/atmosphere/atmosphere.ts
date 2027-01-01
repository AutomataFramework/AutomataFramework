import type { Vector3D } from '@automataframework/core'
import { retroFogLights } from '../../../fog/grid/retro.ts'
import { skyNodes } from '../../../sky/sky-node.ts'
import { cloudLayer, cloudNode } from '../../../clouds/layer.ts'
import { environmentSky } from '../../../clouds/environment.ts'
import { sunlight3D, type Sun } from '../../../sky/sun.ts'
import { atmosphere, prepareFog, type FogView } from '../../../fog/node.ts'
import type { RenderOwner } from '@automataframework/core/render'
import type { SkyLook } from '../../../sky/tables.ts'
import type { PassSettings, Atmosphere } from '../../../appearance/types.ts'
import type { RenderNode } from '../../types.ts'
import { lightRows } from '../../../shaders/shared/shadows/layout.ts'
import { retroLightLength } from '../../../shaders/retro/light/layout.ts'
import { filmLength, filmOffset, floatsPerRow } from '../../../shaders/shared/layout.ts'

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
    passes?.fogModel === 'height' || passes?.fogVolumes
      ? {
          retro: true,
          tier: current().level,
          orthographic,
          fog: readFog,
          film: new Float32Array(filmLength * floatsPerRow),
          lights: new Float32Array((retroLightLength + lightRows.points.index) * floatsPerRow),
        }
      : undefined
  const prepared = passes && fog ? prepareFog(owner, passes, fog) : undefined

  let hadFrame = false
  return {
    sky,
    clouds: layer ?? sky?.scattering?.clouds,
    fog,
    update(eye: Vector3D, projection: Float32Array, photo: boolean, lights: Float32Array, shadows: Float32Array) {
      if (!fog || !prepared?.grid) return
      const { x, y, z } = eye
      fog.lights.set(lights)
      fog.film.set(projection, filmOffset.projection)
      fog.film.set([x, y, z], filmOffset.eye)
      fog.film[filmOffset.hasPreviousFrame] = photo ? 0 : Number(hadFrame)
      hadFrame = !photo
      fog.lights.set(shadows.subarray(0, lightRows.points.x), retroLightLength * floatsPerRow)
    },
    insert(nodes: RenderNode[]) {
      const skies = sky?.scattering ? skyNodes(owner, sky.scattering) : layer && [cloudNode(layer, current, readSun)]
      if (passes && fog) atmosphere(owner, passes, fog, nodes, prepared, retroFogLights, skies)
      else if (skies) nodes.unshift(...skies)
    },
  }
}
