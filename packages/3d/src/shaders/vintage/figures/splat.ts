import type { Node } from 'three/webgpu'
import {
  Discard,
  Fn,
  If,
  attribute,
  cross,
  dot,
  float,
  instanceIndex,
  mix,
  smoothstep,
  uint,
  varying,
  varyingProperty,
  vec2,
  vec4,
} from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import { filteredEllipse, splatInView, splatSlope } from '../../shared/splat.ts'
import { wedge } from '../light/environment.ts'
import type { Pair, Row, Scalar, Triple } from '../light/inputs.ts'
import { figureColour, figureInputs, figureVertex } from './figure.ts'

export const vintageRadius = Fn(([major, minor, settings]: [Pair, Pair, Row]) => {
  const aspect = vec2(settings.z.div(settings.y), 1)
  const square = (slope: Pair) => dot(slope.mul(aspect), slope.mul(aspect))
  const facing = wedge(major, minor)
    .abs()
    .mul(aspect.x)
    .div(square(major).add(square(minor)).max(1e-12))
  const scale = mix(0.55, 1, smoothstep(0.06, 0.35, facing))
  return settings.x.abs().mul(settings.x.lessThan(0).select(scale, 1))
})
export const vintageCoverage = (local: Pair, opacity: Scalar) =>
  smoothstep(0.5, 1, dot(local, local)).oneMinus().mul(opacity)
export const keepSplat = (index: Node<'uint'>, ratio: Scalar) =>
  float(index.mul(uint(2654435761)).shiftRight(uint(8))).lessThan(ratio.mul(16777216))

export const vintageSplat: ShaderSource = {
  name: 'vintage splat',
  features: ['DEPTH_ONLY'],
  parameters: [],
  inputs: figureInputs,
  build(context) {
    const { position: centre, world, projection, normals, data } = figureVertex(context, true)
    const axis = varyingProperty('vec3', 'axis')
    const local = varying(attribute<'vec3'>('position', 'vec3').xy)
    const tint = varying(attribute<'vec4'>('tint', 'vec4'))
    const position = Fn(() => {
      const settings = data.draw(17),
        middle = centre.toVar()
      const result = vec4(2, 2, 2, 1).toVar()
      If(splatInView(middle).and(keepSplat(instanceIndex, settings.w)), () => {
        const normal = attribute<'vec3'>('axisA', 'vec3'),
          major = attribute<'vec3'>('axisB', 'vec3'),
          minor = attribute<'vec3'>('axisC', 'vec3')
        const slope = (direction: Triple) => splatSlope(projection.mul(vec4(direction, 0)), middle).toVar()
        const first = slope(normal),
          second = slope(major),
          third = slope(minor)
        const radius = vintageRadius(second, third, settings).toVar()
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
        Discard(vintageCoverage(local, tint.a).lessThan(0.08))
        if (context.choice.features.includes('DEPTH_ONLY')) return vec4(0)
        return figureColour(data, world, axis, tint.rgb.mul(data.draw(8).rgb), false)
      })(),
    }
  },
}
