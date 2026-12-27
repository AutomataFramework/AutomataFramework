import { lightingMode } from '../lighting/layout.ts'
import { drawEye } from '../frame/slots.ts'
import { mappedSurface } from '../../surface/tint.ts'
import { modernSceneSlots } from './slots.ts'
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
import { bayerThreshold } from '@automataframework/core/render'
import { imageAt, pictures } from '../frame/frame.ts'
import { illuminateModern, modernLighting, type Lighting } from '../lighting/light.ts'
import { eyeDirection, studioDirection } from '../lighting/brdf.ts'
import { pondVertex, pondColour } from '../water/waves.ts'
import { shadowResult, forwardInputs, lightLimit, projection, surfaceResult } from './surface.ts'

type Vertex = { point: Triple; axis: Triple; tangent: Triple; uv: Pair; sky: Row; atlas: Pair }
function crease(data: Lighting, v: Vertex, hdr: boolean) {
  const { draw, lights } = data
  const sceneDraw = modernSceneSlots(draw)
  const sun = lights.sunDirection
  const wall = vec2(dot(sun, v.tangent), sun.y)
  const direction = v.axis.y.abs().greaterThanEqual(0.001).select(sun.xz, wall)
  const first = v.uv.sub(sceneDraw.creaseMinimum).add(step(vec2(0), direction))
  const last = sceneDraw.creaseMaximum.sub(v.uv).add(step(vec2(0), direction.negate()))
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
  const sceneDraw = modernSceneSlots(draw)
  const maps = mappedSurface(context.input, draw, uv, axis, tangent)
  const tiled = sceneDraw.repeatWidth.greaterThan(0)
  const st = tiled.select(uv.mul(sceneDraw.repeat), uv)
  const bump = imageAt(context.input, 'bumps').sample(st)
  const original = tiled.select(bump.a.add(sceneDraw.roughnessOffset).clamp(0.04, 1), sceneDraw.roughness)
  const rough = maps.enabled.select(maps.rough, original)
  const delta = bump.xy.mul(255).sub(128).div(127).mul(sceneDraw.normalStrength)
  const sign = step(0.5, sceneDraw.hasLightmapRegion).mul(2).mul(step(0.001, axis.y)).oneMinus()
  const generated = normalize(axis.add(tangent.mul(delta.x)).add(cross(axis, tangent).mul(delta.y).mul(sign)))
  const surfaceNormal = maps.enabled.select(maps.normal(), generated)
  const atlas = imageAt(context.input, 'atlas').sample(v.atlas).level(float(0))
  const mode = sceneDraw.lightingMode
  const ao = mode.greaterThan(lightingMode.baked).select(sky.x.mul(sky.z.mul(0.12).add(0.55)).add(0.09), 1)
  const texel = imageAt(context.input, 'picture').sample(st)
  const ambient = mode.equal(lightingMode.probes).select(sky.xyz, atlas.rgb.mul(atlas.a).mul(8).mul(ao))
  const colour = Fn(() => {
    // Both implicit-LOD texture reads need derivatives before any fragment is discarded.
    const pigment = texel.toVar()
    const base = maps.enabled.select(maps.colour(sceneDraw.albedo), sceneDraw.albedo.mul(pigment.rgb)).toVar()
    const fragmentNormal = surfaceNormal.toVar()
    Discard(sceneDraw.opacity.lessThan(0.99).and(sceneDraw.opacity.lessThan(bayerThreshold(screenCoordinate.xy))))
    Discard(
      sceneDraw.hasLightmapRegion
        .greaterThan(0)
        .and(dot(axis, data.orthographic ? eyeDirection(draw, point, true) : drawEye(draw).sub(point)).lessThan(0)),
    )
    Discard(sceneDraw.decalCutout.greaterThan(0).and(pigment.a.lessThan(0.5)))
    const visibility = float(1).toVar()
    If(sceneDraw.hasLightmapRegion.greaterThan(0), () => {
      visibility.assign(crease(data, v, context.choice.features.includes('HDR')))
    })
    const bent = normalize(surfaceNormal.add(vec3(sky.yz, 0).mul(0.5)))
    const lit = illuminateModern(data, {
      base,
      metal: sceneDraw.metallic,
      rough,
      normal: fragmentNormal,
      point,
      ambient,
      mode,
      sky: sky.x,
      ao,
      bent,
      visibility,
    })
    const view = eyeDirection(draw, point, data.orthographic)
    const result = lit.mul(visibility.mul(0.28).add(0.72)).toVar()
    data.direct?.mulAssign(visibility.mul(0.28).add(0.72))
    If(mode.equal(lightingMode.calibration), () => {
      result.addAssign(studioLobe(view, fragmentNormal, rough).mul(lights.ambientStrength))
    })
    If(sceneDraw.emission.greaterThan(0), () => {
      const emission = base
        .mul(sceneDraw.emission)
        .mul(film.emissionGain)
        .mul(dot(fragmentNormal, view).max(0).pow(3).mul(0.94).add(0.06))
      data.direct?.mulAssign(0.05)
      result.assign(result.mul(0.05).add(emission))
    })
    return result
  })()
  return surfaceResult(context, data, {
    point,
    prior: point,
    normal: surfaceNormal,
    rough: rough.max(0.004),
    colour,
    alpha: float(1),
  })
}

export const modernScene: ShaderSource = {
  name: 'modern scene',
  features: ['ORTHOGRAPHIC', 'DEBAND', 'DEPTH_ONLY', 'HDR', 'OCCLUSION', 'CONTACT'],
  parameters: lightLimit,
  inputs: [
    ...forwardInputs,
    ...pictures('details', 'picture', 'atlas', 'bumps', 'roughnessMap'),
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
  features: ['ORTHOGRAPHIC', 'DEBAND', 'DEPTH_ONLY'],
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
