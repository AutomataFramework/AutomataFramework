import {
  Discard,
  Fn,
  If,
  attribute,
  cross,
  dot,
  exp,
  float,
  int,
  normalize,
  screenCoordinate,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import type { ShaderContext, ShaderSource } from '@automataframework/core/render'
import { recordAt, type Pair, type Row, type Scalar, type Triple } from '../../shared/records.ts'
import { bayerThreshold } from '../../shared/bayer.ts'
import { imageAt, pictures } from '../frame/frame.ts'
import { illuminateModern, modernLighting, type Lighting } from '../lighting/light.ts'
import { eyeDirection, studioDirection } from '../lighting/brdf.ts'
import { pondVertex, pondColour } from '../water/waves.ts'
import { shadowResult, forwardInputs, lightLimit, projection, surfaceResult } from './surface.ts'

type Vertex = { point: Triple; axis: Triple; tangent: Triple; uv: Pair; sky: Row; atlas: Pair }
function crease(data: Lighting, v: Vertex, hdr: boolean) {
  const { draw, lights } = data
  const sun = lights(0).xyz
  const wall = vec2(dot(sun, v.tangent), sun.y)
  const direction = v.axis.y.abs().greaterThanEqual(0.001).select(sun.xz, wall)
  const first = v.uv.sub(draw(7).xy).add(step(vec2(0), direction))
  const last = draw(8)
    .xy.sub(v.uv)
    .add(step(vec2(0), direction.negate()))
  const edge = first.min(last)
  return smoothstep(0.026, hdr ? 0.06 : 0.1, edge.x.min(edge.y))
}
export function studioLobe(view: Triple, normal: Triple, rough: Scalar) {
  const half = normalize(view.add(studioDirection()))
  const progress = rough.sub(0.05).div(0.95).max(0).sqrt()
  const width = progress.mul(0.32).add(0.145)
  const lobe = exp(dot(half, normal).sub(1).div(width.mul(width)))
  return lobe.mul(progress.mul(-0.024).add(0.04)).div(width.mul(width))
}
function shade(context: ShaderContext, data: Lighting, v: Vertex) {
  const { draw, film, lights } = data
  const { point, axis, tangent, sky, uv } = v
  const tiled = draw(6).y.greaterThan(0)
  const st = tiled.select(uv.mul(draw(6).yz), uv)
  const bump = imageAt(context.input, 'bumps').sample(st)
  const rough = tiled.select(bump.a.add(draw(6).w).clamp(0.04, 1), draw(5).x)
  const delta = bump.xy.mul(255).sub(128).div(127).mul(draw(5).y)
  const sign = step(0.5, draw(8).w).mul(2).mul(step(0.001, axis.y)).oneMinus()
  const normal = normalize(axis.add(tangent.mul(delta.x)).add(cross(axis, tangent).mul(delta.y).mul(sign)))
  const atlas = imageAt(context.input, 'atlas').sample(v.atlas).level(float(0))
  const power = draw(5).w
  const ao = power.greaterThan(0).select(sky.x.mul(sky.z.mul(0.12).add(0.55)).add(0.09), 1)
  const texel = imageAt(context.input, 'picture').sample(st)
  const ambient = power.equal(3).select(sky.xyz, atlas.rgb.mul(atlas.a).mul(8).mul(ao))
  const colour = Fn(() => {
    // Both implicit-LOD texture reads need derivatives before any fragment is discarded.
    const pigment = texel.toVar()
    const surfaceNormal = normal.toVar()
    Discard(
      draw(9)
        .w.lessThan(0.99)
        .and(draw(9).w.lessThan(bayerThreshold(screenCoordinate.xy))),
    )
    Discard(
      draw(8)
        .w.greaterThan(0)
        .and(dot(axis, draw(9).xyz.sub(point)).lessThan(0)),
    )
    Discard(draw(7).w.greaterThan(0).and(pigment.a.lessThan(0.5)))
    const visibility = float(1).toVar()
    If(draw(8).w.greaterThan(0), () => {
      visibility.assign(crease(data, v, context.choice.features.includes('HDR')))
    })
    const base = draw(4).rgb.mul(pigment.rgb)
    const bent = normalize(normal.add(vec3(sky.yz, 0).mul(0.5)))
    const lit = illuminateModern(data, {
      base,
      metal: draw(4).w,
      rough,
      normal: surfaceNormal,
      point,
      ambient,
      power,
      sky: sky.x,
      ao,
      bent,
      visibility,
    })
    const view = eyeDirection(draw, point)
    const result = lit.mul(visibility.mul(0.28).add(0.72)).toVar()
    If(power.equal(2), () => {
      result.addAssign(studioLobe(view, surfaceNormal, rough).mul(lights(20).w))
    })
    If(draw(5).z.greaterThan(0), () => {
      const emission = base
        .mul(draw(5).z)
        .mul(film(14).z)
        .mul(dot(surfaceNormal, view).max(0).pow(3).mul(0.94).add(0.06))
      result.assign(result.mul(0.05).add(emission))
    })
    return result
  })()
  return surfaceResult(context, data, { point, prior: point, normal, rough: rough.max(0.004), colour, alpha: float(1) })
}

export const modernScene: ShaderSource = {
  name: 'modern scene',
  features: ['DEBAND', 'DEPTH_ONLY', 'HDR', 'OCCLUSION'],
  parameters: lightLimit,
  inputs: [
    ...forwardInputs,
    ...pictures('details', 'picture', 'atlas', 'bumps'),
    { name: 'previousAO', type: 'texture', feature: 'OCCLUSION' },
  ],
  build(context) {
    const data = modernLighting(context)
    const place = attribute<'vec3'>('position', 'vec3')
    const position = projection(context, data).mul(vec4(place, 1))
    if (context.choice.features.includes('DEPTH_ONLY')) return shadowResult(position)
    // Keep the common mesh layout. Two records add tangent, lightmap coordinates and sky.
    const details = recordAt(imageAt(context.input, 'details')),
      index = int(vertexIndex).mul(2)
    const vertex = {
      point: varying(place),
      axis: varying(attribute<'vec3'>('normal', 'vec3')),
      uv: varying(attribute<'vec2'>('coordinates', 'vec2')),
      tangent: varying(details(index).xyz),
      atlas: varying(vec2(details(index).w, details(index.add(1)).w)),
      sky: varying(details(index.add(1))),
    }
    return { position, ...shade(context, data, vertex) }
  },
}
export const modernPond: ShaderSource = {
  name: 'modern pond',
  features: ['DEBAND', 'DEPTH_ONLY'],
  parameters: lightLimit,
  inputs: forwardInputs,
  build(context) {
    const data = modernLighting(context)
    const uv = attribute<'vec2'>('coordinates', 'vec2')
    const place = pondVertex(data.draw, uv)
    const position = projection(context, data).mul(vec4(place, 1))
    if (context.choice.features.includes('DEPTH_ONLY')) return shadowResult(position)
    const point = varying(place)
    const colour = pondColour(data, varying(uv), point)
    return {
      position,
      ...surfaceResult(context, data, {
        point,
        prior: point,
        normal: vec3(0, 1, 0),
        rough: float(0),
        colour,
        alpha: float(1),
      }),
    }
  },
}
