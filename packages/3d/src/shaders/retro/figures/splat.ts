import { filmOutputs } from '../light/light.ts'
import { paintInput, vertexLighting } from '../../painted/light.ts'
import { layerOverlays } from '../../figure-surface/overlays.ts'
import { figureTint } from '../../shared/slots.ts'
import { Fn, attribute, varying, vec3, vec4 } from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import { indexedSplat, levelMask, rowInputs } from '../../shared/splat-rows.ts'
import { splatColour } from '../../splat/footprint.ts'
import { splatVertex } from '../../splat/splat.ts'
import { figureColour, figureInputs, figureVertex } from './figure.ts'

export const buildRetroSplat: Pick<ShaderSource, 'features' | 'inputs' | 'build'> = {
  features: ['PAINTED', 'VERTEX_LAMPS', 'ROWS', 'SORTED', 'ORTHOGRAPHIC', 'DEPTH_ONLY', 'UNLIT', 'CLOUD_SHADOW'],
  inputs: [...figureInputs, paintInput, ...rowInputs],
  build(context) {
    const point = indexedSplat(context)
    const mask = levelMask(context, point)
    const depthOnly = context.choice.features.includes('DEPTH_ONLY')
    const vertex = figureVertex(context, true, point)
    const { position: centre, vertexPoint, world, projection, normals, data, movedNormal } = vertex
    const { position, axis, local, filter } = splatVertex(
      centre,
      projection,
      normals,
      data.draw,
      context.choice.features.includes('ORTHOGRAPHIC'),
      depthOnly,
      point,
      movedNormal,
    )
    const tint = varying(point?.tint ?? attribute<'vec4'>('tint', 'vec4'))
    const albedo = context.choice.features.includes('SCREEN_ALBEDO') ? vec3(0).toVar() : undefined
    const colour = Fn(() => {
      const finish = splatColour(local, tint.a, filter, mask, point?.sorted)
      if (depthOnly) return vec4(0)
      const surface = layerOverlays(context, tint.rgb.mul(figureTint(data.draw)))
      albedo?.assign(surface.base)
      return finish(
        figureColour(
          vertexLighting(data, context.choice.features, vertexPoint, axis),
          world,
          axis,
          surface.base,
          false,
          context.choice.features.includes('UNLIT'),
          undefined,
          context.choice.features.includes('ORTHOGRAPHIC'),
          surface.rough,
        ),
      )
    })()
    const outputs = filmOutputs(context, data, world, axis, colour)
    return { position, centre, priorPoint: vertexPoint, colour, albedo, outputs }
  },
}
