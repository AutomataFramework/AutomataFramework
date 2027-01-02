import { splatTransmission } from './slots.ts'
import { figureTint } from '../../shared/slots.ts'
import { Fn, attribute, varying } from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import { indexedSplat, levelMask, rowInputs } from '../../shared/splat-rows.ts'
import { splatColour } from '../../splat/footprint.ts'
import { splatVertex } from '../../splat/splat.ts'
import { shadowResult } from '../forward/surface.ts'
import { figureBindings, figureResult, pose } from './figure.ts'

export const buildPhysicalSplat: Pick<ShaderSource, 'features' | 'inputs' | 'build'> = {
  features: ['ROWS', 'SORTED', 'ORTHOGRAPHIC', 'DEBAND', 'DEPTH_ONLY', 'HDR', 'CONTACT', 'UNLIT', 'CLOUD_SHADOW'],
  inputs: [...figureBindings, ...rowInputs],
  build(context) {
    const point = indexedSplat(context)
    const mask = levelMask(context, point)
    const depthOnly = context.choice.features.includes('DEPTH_ONLY')
    const vertex = pose(context, true, point)
    const { position: centre, transform, data, normals } = vertex
    const { position, axis, local, filter } = splatVertex(
      centre,
      transform,
      normals,
      data.draw,
      context.choice.features.includes('ORTHOGRAPHIC'),
      depthOnly,
      point,
      vertex.movedNormal,
    )
    const tint = varying(point?.tint ?? attribute<'vec4'>('tint', 'vec4'))
    const finish = () => splatColour(local, tint.a, filter, mask, point?.sorted)
    if (depthOnly) {
      const shadow = shadowResult(position)
      return {
        ...shadow,
        colour: Fn(() => {
          finish()
          return shadow.colour
        })(),
      }
    }
    const pigment = tint.rgb.mul(figureTint(data.draw))
    const result = figureResult(context, vertex, axis, pigment, { transmission: splatTransmission(data.draw) })
    return {
      ...result,
      position,
      centre,
      priorPoint: vertex.priorPoint,
      colour: Fn(() => {
        return finish()(result.colour)
      })(),
    }
  },
}
