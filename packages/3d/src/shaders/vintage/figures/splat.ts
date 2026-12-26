import { figureTint, splatSettings } from '../../shared/slots.ts'
import { filteredCoverage, filteredRadius, keepSplat, wedge } from '../../shared/footprint.ts'
import {
  Discard,
  Fn,
  If,
  attribute,
  cross,
  dot,
  instanceIndex,
  varying,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import { filteredEllipse, splatInView, splatSlope } from '../../shared/splat.ts'
import type { Triple } from '../light/inputs.ts'
import { figureColour, figureInputs, figureVertex } from './figure.ts'

export const vintageSplat: ShaderSource = {
  name: 'vintage splat',
  features: ['ORTHOGRAPHIC', 'DEPTH_ONLY', 'UNLIT'],
  parameters: [],
  inputs: figureInputs,
  build(context) {
    const { position: centre, world, projection, normals, data } = figureVertex(context, true)
    const axis = varyingProperty('vec3', 'axis')
    const local = varying(attribute<'vec3'>('position', 'vec3').xy)
    const tint = varying(attribute<'vec4'>('tint', 'vec4'))
    const position = Fn(() => {
      const settings = splatSettings(data.draw),
        middle = centre.toVar()
      const result = vec4(2, 2, 2, 1).toVar()
      axis.assign(vec3(0))
      If(splatInView(middle).and(keepSplat(instanceIndex, settings.w)), () => {
        const normal = attribute<'vec3'>('axisA', 'vec3'),
          major = attribute<'vec3'>('axisB', 'vec3'),
          minor = attribute<'vec3'>('axisC', 'vec3')
        const slope = (direction: Triple) => splatSlope(projection.mul(vec4(direction, 0)), middle).toVar()
        const first = slope(normal),
          second = slope(major),
          third = slope(minor)
        const radius = filteredRadius(second, third, settings).toVar()
        const ellipse = filteredEllipse(
          first.mul(radius),
          second.mul(radius),
          third.mul(radius),
          middle.w,
          settings.yz,
        ).toVar()
        const offset = vec2(ellipse.x.mul(local.x), ellipse.y.mul(local.x).add(ellipse.z.mul(local.y)))
        result.assign(middle.add(vec4(offset, 0, 0)))
        const side = dot(normal, normal).greaterThan(0).select(normal, cross(major, minor))
        axis.assign(normals.mul(wedge(second, third).lessThan(0).select(side.negate(), side)))
      })
      return result
    })()
    return {
      position,
      colour: Fn(() => {
        Discard(filteredCoverage(local, tint.a).lessThan(0.08))
        if (context.choice.features.includes('DEPTH_ONLY')) return vec4(0)
        return figureColour(
          data,
          world,
          axis,
          tint.rgb.mul(figureTint(data.draw)),
          false,
          context.choice.features.includes('UNLIT'),
          undefined,
          context.choice.features.includes('ORTHOGRAPHIC'),
        )
      })(),
    }
  },
}
