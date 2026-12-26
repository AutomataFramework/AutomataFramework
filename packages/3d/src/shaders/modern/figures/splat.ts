import { figureTint, splatSettings } from '../../shared/slots.ts'
import { Discard, Fn, attribute, cross, dot, instanceIndex, varying, vec2, vec4 } from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import { filteredCoverage, filteredRadius, keepSplat, wedge } from '../../shared/footprint.ts'
import { filteredEllipse, splatInView, splatSlope } from '../../shared/splat.ts'
import type { Triple } from '../../shared/records.ts'
import { shadowResult, lightLimit } from '../forward/surface.ts'
import { figureBindings, figureResult, pose } from './figure.ts'

export const modernSplat: ShaderSource = {
  name: 'modern splat',
  features: ['ORTHOGRAPHIC', 'DEBAND', 'DEPTH_ONLY', 'HDR', 'UNLIT'],
  parameters: lightLimit,
  inputs: figureBindings,
  build(context) {
    const vertex = pose(context, true)
    const { position: centre, transform, data, normals } = vertex
    const settings = splatSettings(data.draw)
    const normal = attribute<'vec3'>('axisA', 'vec3')
    const major = attribute<'vec3'>('axisB', 'vec3'),
      minor = attribute<'vec3'>('axisC', 'vec3')
    const local = attribute<'vec3'>('position', 'vec3').xy
    const slope = (direction: Triple) => splatSlope(transform.mul(vec4(direction, 0)), centre)
    const a = slope(normal),
      b = slope(major),
      c = slope(minor)
    const radius = filteredRadius(b, c, settings)
    const ellipse = filteredEllipse(a.mul(radius), b.mul(radius), c.mul(radius), centre.w, settings.yz)
    const offset = vec2(ellipse.x.mul(local.x), ellipse.y.mul(local.x).add(ellipse.z.mul(local.y)))
    const visible = splatInView(centre).and(keepSplat(instanceIndex, settings.w))
    const position = visible.select(centre.add(vec4(offset, 0, 0)), vec4(2, 2, 2, 1))
    if (context.choice.features.includes('DEPTH_ONLY')) return shadowResult(position)
    const side = dot(normal, normal).greaterThan(0).select(normal, cross(major, minor))
    const axis = varying(normals.mul(wedge(b, c).lessThan(0).select(side.negate(), side)))
    const tint = varying(attribute<'vec4'>('tint', 'vec4'))
    const place = varying(local)
    const result = figureResult(context, vertex, axis, tint.rgb.mul(figureTint(data.draw)), true)
    return {
      ...result,
      position,
      colour: Fn(() => {
        Discard(filteredCoverage(place, tint.a).lessThan(0.08))
        return result.colour
      })(),
    }
  },
}
