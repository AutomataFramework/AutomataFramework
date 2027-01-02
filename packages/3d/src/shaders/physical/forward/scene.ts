import { bakedSkyLight } from '../../surface/baked-light/sky.ts'
import { snowCover } from '../../surface/snow/ground.ts'
import { sheltered } from '../../shared/shelter/roof.ts'
import { layerBlend } from '../../surface/layers/layers.ts'
import { globalProbeLight } from '../../surface/probes.ts'
import { sampleLightmap } from '../../surface/lightmap.ts'
import { specularFootprint, widenSpecular } from '../../surface/specular/widen.ts'
import { bentSpecularVisibility } from '../../surface/specular/occlusion.ts'
import { warp } from '../../geometry/grid.ts'
import { cornerOcclusion } from '../../shared/corners.ts'
import { faceViewer, glassSurface } from '../../surface/glass.ts'
import { wetColour, wetRoughness, wetSurface } from '../../surface/puddles.ts'
import { lightingMode } from '../lighting/layout.ts'
import { footprintOf } from '../../surface/band-limit.ts'
import { mapRows } from '../../shared/layout.ts'
import { shellSign, surfaceMapping } from '../../surface/detail/detail.ts'
import { wornLinearColour } from '../../surface/tint.ts'
import { physicalSceneSlots } from './slots.ts'
import {
  Discard,
  Fn,
  If,
  attribute,
  dot,
  exp,
  float,
  int,
  normalize,
  reflect,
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
import { illuminateModern, localLights, physicalLighting, radiance, type Lighting } from '../lighting/light.ts'
import { eyeDirection, studioDirection } from '../../surface/brdf.ts'
import { pondVertex, pondColour } from '../../water/waves.ts'
import { shadowResult, forwardInputs, projection, surfaceResult } from './surface.ts'

type Vertex = {
  point: Triple
  axis: Triple
  tangent: Triple
  uv: Pair
  sky: Row
  daylight?: Triple | undefined
  atlas: Pair
}
function crease(data: Lighting, v: Vertex, hdr: boolean, footprint: Scalar) {
  const { draw, lights } = data
  const sceneDraw = physicalSceneSlots(draw)
  const sun = lights.sunDirection
  const wall = vec2(dot(sun, v.tangent), sun.y)
  const direction = v.axis.y.abs().greaterThanEqual(0.001).select(sun.xz, wall)
  const first = v.uv.sub(sceneDraw.creaseMinimum).add(step(vec2(0), direction))
  const last = sceneDraw.creaseMaximum.sub(v.uv).add(step(vec2(0), direction.negate()))
  // The filter can span the joint even when the sample centre is inside the face.
  const edge = first.min(last).sub(footprint)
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
  const blend = context.choice.features.includes('BLEND_FADES')
  const { point, axis, sky, uv } = v
  const sceneDraw = physicalSceneSlots(draw)
  const bitangentSign = shellSign(sceneDraw.hasLightmapRegion, axis)
  const maps = surfaceMapping(context, draw, v, () => eyeDirection(draw, point, data.orthographic), bitangentSign)
  const view = eyeDirection(draw, point, data.orthographic)
  const transmission = draw(mapRows.transmission.index).x
  const glass = transmission.greaterThan(0)
  const normal = Fn(() => {
    const dry = maps.enabled.select(maps.normal(), axis).toVar()
    return glass.select(faceViewer(dry, view), dry)
  })()
  const exposure = context.choice.features.includes('SHELTER')
    ? glass
        .or(sheltered(recordAt(imageAt(context.input, 'roofs')), float(1), point))
        .select(0, 1)
        .toVar()
    : glass.select(0, 1)
  const wet = wetSurface(context.globals, point, normal, footprintOf(point.xz), () => exposure).toVar()
  const snow = context.choice.features.includes('SNOW')
    ? snowCover(context, point, wet.xyz, exposure, view, lights.sunDirection)
    : undefined
  const surfaceNormal = snow?.normal ?? wet.xyz
  const filter = context.choice.features.includes('SPECULAR_AA')
  const dryRough = maps.enabled.select(maps.rough, sceneDraw.roughness)
  const texel = imageAt(context.input, 'picture').sample(uv)
  const layered = context.choice.features.includes('SURFACE_LAYERS') || context.choice.features.includes('WEATHERING')
  const finish = layered
    ? layerBlend(
        context,
        { point, axis, uv, sky: sky.x },
        {
          base: maps.enabled
            .select(
              maps.colour(sceneDraw.albedo),
              wornLinearColour(sceneDraw.albedo.mul(texel.rgb), uv, footprintOf(uv), draw(mapRows.surface.index).w),
            )
            .max(0),
          rough: dryRough,
          metal: sceneDraw.metallic,
        },
      )
    : undefined
  const metal = finish?.metal ?? sceneDraw.metallic
  const damp = wetRoughness(finish?.rough ?? dryRough, wet.w)
  const materialRoughness = snow?.roughness(damp) ?? damp
  const specular = filter ? specularFootprint(materialRoughness, surfaceNormal, axis) : undefined
  const rough = specular?.rough ?? materialRoughness
  const baked = sampleLightmap(imageAt(context.input, 'atlas'), v.atlas, context.choice.features)
  const mode = sceneDraw.lightingMode
  const ao = mode.greaterThan(lightingMode.baked).select(sky.x.mul(sky.z.mul(0.12).add(0.55)).add(0.09), 1)
  const perPixel = context.choice.features.includes('GLOBAL_PROBES')
  const ambient = mode.equal(lightingMode.probes).select(sky.xyz, baked.mul(ao))
  const albedo = context.choice.features.includes('SCREEN_ALBEDO') ? vec3(0).toVar() : undefined
  const colour = Fn(() => {
    // Both implicit-LOD texture reads need derivatives before any fragment is discarded.
    const pigment = texel.toVar()
    const footprint = footprintOf(uv).toVar()
    const flat = wornLinearColour(sceneDraw.albedo.mul(pigment.rgb), uv, footprint, draw(mapRows.surface.index).w)
    const base = wetColour(
      finish?.base ?? maps.enabled.select(maps.colour(sceneDraw.albedo), flat).max(0),
      wet.w,
    ).toVar()
    if (snow) base.assign(snow.colour(base))
    albedo?.assign(base.mul(metal.oneMinus()))
    const fragmentNormal = surfaceNormal.toVar()
    const reflectionNormal = specular?.direction.toVar()
    const glassRoughness = filter ? widenSpecular(float(0.05), fragmentNormal).toVar() : undefined
    if (context.choice.features.includes('DITHER_FADES'))
      Discard(sceneDraw.opacity.oneMinus().greaterThan(bayerThreshold(screenCoordinate.xy)))
    else if (!blend)
      Discard(sceneDraw.opacity.lessThan(0.99).and(sceneDraw.opacity.lessThan(bayerThreshold(screenCoordinate.xy))))
    Discard(sceneDraw.hasLightmapRegion.greaterThan(0).and(glass.not()).and(dot(axis, view).lessThan(0)))
    Discard(sceneDraw.decalCutout.greaterThan(0).and(pigment.a.lessThan(0.5)))
    const visibility = float(1).toVar()
    If(sceneDraw.hasLightmapRegion.greaterThan(0), () => {
      visibility.assign(crease(data, v, context.choice.features.includes('HDR'), footprint))
    })
    const bent = normalize(surfaceNormal.add(vec3(sky.yz, 0).mul(0.5)))
    const surface = {
      base,
      metal,
      rough,
      reflectionNormal,
      specularVisibility: context.choice.features.includes('BENT_OCCLUSION')
        ? mode
            .equal(lightingMode.probes)
            .select(
              1,
              bentSpecularVisibility(sky.xyz, reflect(view.negate(), reflectionNormal ?? fragmentNormal), rough),
            )
        : undefined,
      normal: fragmentNormal,
      point,
      perPixel,
      ambient: perPixel
        ? globalProbeLight(context, point, axis, mode.equal(lightingMode.probes).select(float(-1), sky.x))
        : ambient,
      corners: cornerOcclusion(context.choice.features),
      mode,
      sky: sky.x,
      ao,
      bent,
      daylight: v.daylight,
      visibility,
    }
    const lit = illuminateModern(data, surface)
    const result = lit.mul(visibility.mul(0.28).add(0.72)).toVar()
    if (snow) result.addAssign(snow.shine.mul(lights.sunRadiance.y.min(1)))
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
    const output = vec4(result, 1).toVar()
    If(glass, () => {
      const region = draw(mapRows.pane.index)
      const pane = uv.sub(region.xy).mul(region.zw)
      const ray = reflect(view.negate(), reflectionNormal ?? fragmentNormal)
      const environment =
        data.probe?.(ray, glassRoughness ?? float(0)) ??
        radiance(data.sky, ray, glassRoughness ? glassRoughness.mul(lights.skyMaxLevel) : float(0))
      const skyLight = data.local?.(point, ray, glassRoughness ?? float(0), environment) ?? environment
      const reflection = surface.specularVisibility ? skyLight.mul(surface.specularVisibility) : skyLight
      const glint = localLights(data, {
        ...surface,
        base: vec3(0),
        metal: float(0),
        rough: glassRoughness ?? float(0.05),
      })
      output.assign(glassSurface(result, reflection, glint, pane, dot(view, fragmentNormal), transmission.oneMinus()))
    })
    return output
  })()
  const result = surfaceResult(context, data, {
    point,
    prior: point,
    normal: surfaceNormal,
    rough: rough.max(0.004),
    ...(context.choice.features.includes('REFLECTIVE') && { metal }),
    colour: colour.rgb,
    alpha: blend ? colour.a.mul(sceneDraw.opacity) : colour.a,
  })
  return { ...result, albedo }
}

export const buildPhysicalScene: Pick<ShaderSource, 'features' | 'inputs' | 'build'> = {
  features: ['ORTHOGRAPHIC', 'DEBAND', 'DEPTH_ONLY', 'HDR', 'OCCLUSION', 'CONTACT', 'CLOUD_SHADOW'],
  inputs: [
    ...forwardInputs,
    { name: 'roofs', type: 'texture', feature: 'SHELTER' },
    { name: 'indirect', type: 'texture', feature: 'GLOBAL_PROBES' },
    ...pictures('details', 'picture', 'atlas', 'bumps', 'roughnessMap'),
    { name: 'previousAO', type: 'texture', feature: 'OCCLUSION' },
  ],
  build(context) {
    const data = physicalLighting(context)
    const place = attribute<'vec3'>('position', 'vec3')
    const position = projection(context, data).mul(vec4(place, 1))
    if (context.choice.features.includes('DEPTH_ONLY')) return shadowResult(position)
    // Keep the common mesh layout. Two records add tangent, lightmap coordinates and sky.
    const details = recordAt(imageAt(context.input, 'details')),
      index = int(vertexIndex).mul(2)
    const vertex = {
      point: varying(place),
      axis: varying(attribute<'vec3'>('normal', 'vec3')),
      uv: warp(position, context),
      tangent: varying(details(index).xyz),
      atlas: varying(vec2(details(index).w, details(index.add(1)).w)),
      sky: varying(details(index.add(1))),
      daylight: bakedSkyLight(context, details(index.add(1)).xyz),
    }
    return { position, priorPoint: place, ...shade(context, data, vertex) }
  },
}
export const buildPhysicalPond: Pick<ShaderSource, 'features' | 'inputs' | 'build'> = {
  features: ['ORTHOGRAPHIC', 'DEBAND', 'DEPTH_ONLY'],
  inputs: forwardInputs,
  build(context) {
    const data = physicalLighting(context)
    const uv = attribute<'vec2'>('coordinates', 'vec2')
    const place = pondVertex(data.draw, uv)
    const position = projection(context, data).mul(vec4(place, 1))
    if (context.choice.features.includes('DEPTH_ONLY')) return shadowResult(position)
    const point = varying(place)
    const colour = pondColour(data, warp(position, context, uv), point)
    return {
      position,
      priorPoint: place,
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
