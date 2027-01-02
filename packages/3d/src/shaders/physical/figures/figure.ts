import { overlayColour } from '../../figure-surface/overlay.ts'
import { windSway } from '../../surface/wind/wind.ts'
import { growVertex } from '../../shared/grow.ts'
import { warp } from '../../geometry/grid.ts'
import { modulate, paintedInput } from '../../shared/paint.ts'
import { layerOverlays } from '../../figure-surface/overlays.ts'
import { glancingFade } from '../../figure-surface/cards.ts'
import { restNormal } from '../../splat/splat.ts'
import { movePoint } from '../../shared/deform/point.ts'
import { unitNormal } from '../../shared/light.ts'
import { previousModel, probeSlots, splatSky } from './slots.ts'
import { figureModel, figureNormals, figureTint, figureOpacity } from '../../shared/slots.ts'
import { instance } from '../../shared/instances.ts'
import { panelOffset } from '../../shared/cloth.ts'
import { attribute, float, length, mat3, normalize, varying, vec3, vec4 } from 'three/tsl'
import type { UniformArrayNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput, ShaderSource } from '@automataframework/core/render'
import { boneRows, priorPose, skinMatrix } from '../../shared/skin.ts'
import type { Rows, Scalar, Triple } from '../../shared/records.ts'
import { imageAt, pictures } from '../frame/frame.ts'
import { eyeDirection } from '../../surface/brdf.ts'
import { physicalLighting, illuminateModern } from '../lighting/light.ts'
import { shadowResult, forwardInputs, projection, surfaceResult } from '../forward/surface.ts'

export const figureBindings: readonly ShaderInput[] = [
  ...forwardInputs,
  ...pictures('cloth', 'offsets'),
  { name: 'boneRows', type: 'vec4', length: boneRows.length! },
  { name: 'priorRows', type: 'vec4', length: boneRows.length!, feature: 'HDR' },
] as const
export function pose(
  context: ShaderContext,
  splat: boolean,
  point?: ReturnType<typeof import('../../shared/splat-rows.ts').indexedSplat>,
) {
  const { input, choice } = context
  const data = physicalLighting(context),
    { draw } = data
  const skin = (name: string) =>
    skinMatrix(
      input(name) as unknown as UniformArrayNode<'vec4'>,
      point?.joints ?? attribute<'uvec4'>('joints', 'uvec4'),
      point?.weights ?? attribute<'vec4'>('weights', 'vec4'),
    )
  const matrix = skin('boneRows')
  const delta = panelOffset(input, splat, point?.order)
  const box = instance(choice)
  const model = box ? box.model : figureModel(draw)
  const place = vec4(point?.centre ?? attribute<'vec3'>(splat ? 'centre' : 'position', 'vec3'), 1)
  const moved = movePoint(
    context,
    () => place.xyz,
    matrix,
    splat,
    point?.order,
    splat ? () => restNormal(point?.axes) : undefined,
  )
  const placed = box
    ? model.mul(place)
    : model.mul((moved ? vec4(moved.position, 1) : matrix.mul(place)).add(vec4(delta, 0)))
  const normals = box ? box.normals : figureNormals(draw).mul(mat3(matrix))
  const movedNormal = moved ? figureNormals(draw).mul(moved.normal) : undefined
  const rest = growVertex(context, placed, () => movedNormal ?? normals.mul(attribute<'vec3'>('normal', 'vec3')))
  let prior = rest
  const hdr = choice.features.includes('HDR')
  const motion = choice.features.includes('SCREEN_VELOCITY')
  if (!moved && !box && (hdr || motion)) {
    const joints = hdr ? skin('priorRows') : matrix
    prior = priorPose(context, previousModel(draw), joints, place, motion ? delta : undefined)
  }
  const { world, priorPoint } = windSway(rest, { context, height: place.y, plant: box?.wind, previous: prior })
  const view = projection(context, data)
  return {
    data,
    box,
    vertexPoint: world.xyz,
    point: varying(world.xyz),
    priorPoint,
    prior: varying(priorPoint),
    position: view.mul(world),
    normals,
    movedNormal,
    transform: view.mul(model).mul(matrix),
  }
}

export function probeLight(draw: Rows, axis: Triple) {
  const { x, y, z } = axis.div(length(axis).max(0.000001))
  const probe = probeSlots(draw)
  const first = probe.linearY.mul(y).add(probe.linearZ.mul(z)).add(probe.linearX.mul(x))
  const second = probe.crossXY.mul(x).mul(y).add(probe.crossYZ.mul(y).mul(z)).add(probe.crossXZ.mul(x).mul(z))
  const polar = probe.polar.mul(0.31539156).mul(z.mul(z).mul(3).sub(1))
  const equator = probe.equator.mul(0.54627422).mul(x.mul(x).sub(y.mul(y)))
  const ambient = probe.constant
    .mul(0.28209479)
    .add(first.mul(0.48860251))
    .add(second.mul(1.09254843))
    .add(polar)
    .add(equator)
  return ambient.max(vec3(0)).mul(0.48).add(0.1)
}
export function figureResult(
  context: ShaderContext,
  vertex: Pick<ReturnType<typeof pose>, 'data' | 'point' | 'prior'>,
  axis: Triple,
  base: Triple,
  splat: false | { transmission: Scalar },
  finish?: ReturnType<typeof import('../../shared/sprite/quad.ts').spriteFinish>,
) {
  const { data, point, prior } = vertex,
    { draw, lights } = data
  const surface = layerOverlays(context, base, data.lobes?.rough, data.lobes?.metal)
  base = surface.base
  const normal = splat ? unitNormal(axis) : normalize(axis)
  const alpha = context.choice.features.includes('DITHER_FADES') ? float(1) : figureOpacity(draw)
  if (context.choice.features.includes('UNLIT'))
    return surfaceResult(context, data, {
      point,
      prior,
      normal,
      rough: float(0),
      colour: base,
      alpha,
    })
  const sky = splat ? splatSky(draw) : float(0)
  const lit = illuminateModern(data, {
    point,
    normal,
    base: finish?.pigment ?? base,
    ambient: modulate(context, probeLight(draw, axis)),
    ...(surface.rough && { rough: surface.rough }),
    ...(surface.metal && { metal: surface.metal }),
    sky,
  })
  const colour =
    splat && !data.lobes
      ? lit.add(base.mul(splat.transmission).mul(normal.y.negate().max(0)).mul(lights.ambientStrength))
      : lit
  const rough = splat ? splat.transmission.greaterThan(0).select(float(0), float(0.52)) : float(0.52)
  const result = surfaceResult(context, data, {
    point,
    prior,
    normal,
    rough: finish?.rough ?? surface.rough ?? rough,
    ...(surface.metal && { metal: surface.metal }),
    colour: finish ? colour.add(finish.emission) : colour,
    alpha,
  })
  return { ...result, albedo: base }
}
export const buildPhysicalMesh: Pick<ShaderSource, 'features' | 'inputs' | 'build'> = {
  features: [
    paintedInput.feature,
    'ORTHOGRAPHIC',
    'DEBAND',
    'DEPTH_ONLY',
    'HDR',
    'CONTACT',
    'UNLIT',
    'INSTANCES',
    'LATE',
    'CARD',
    'CLOUD_SHADOW',
  ],
  inputs: [...figureBindings, paintedInput, ...pictures('picture')],
  build(context) {
    const vertex = pose(context, false),
      { position, normals, data, box } = vertex
    if (context.choice.features.includes('DEPTH_ONLY')) return shadowResult(position)
    const normal = vertex.movedNormal ?? normals.mul(attribute<'vec3'>('normal', 'vec3'))
    const axis = varying(normal)
    const uv = warp(position, context)
    const pigment = varying(box ? box.tint : attribute<'vec3'>('tint', 'vec3').mul(figureTint(data.draw)))
    const texel = imageAt(context.input, 'picture').sample(uv)
    const base = texel.rgb.mul(pigment)
    const result = figureResult(context, vertex, axis, base, false)
    if (context.choice.features.includes('PASS_COLOUR'))
      result.colour = overlayColour(
        context,
        axis,
        () => eyeDirection(data.draw, vertex.point, data.orthographic),
        context.choice.features.includes('HDR') ? data.film.exposure : undefined,
      )
    if (context.choice.features.includes('CARD')) {
      const fade = glancingFade(normal, eyeDirection(data.draw, vertex.vertexPoint, data.orthographic))
      return { position, colour: vec4(result.colour.rgb, result.colour.a.mul(texel.a).mul(fade)) }
    }
    if (context.choice.features.includes('LATE'))
      return { position, colour: vec4(result.colour.rgb, result.colour.a.mul(texel.a)) }
    if (box)
      return { position, priorPoint: vertex.priorPoint, ...result, outputs: { ...result.outputs, ...box.outputs } }
    return { position, priorPoint: vertex.priorPoint, ...result }
  },
}
