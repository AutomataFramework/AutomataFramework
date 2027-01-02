import { overlayColour } from '../../figure-surface/overlay.ts'
import { windSway } from '../../surface/wind/wind.ts'
import { growVertex } from '../../shared/grow.ts'
import { pixelInput, warp } from '../../geometry/grid.ts'
import { layerOverlays } from '../../figure-surface/overlays.ts'
import { glancingFade } from '../../figure-surface/cards.ts'
import { restNormal } from '../../splat/splat.ts'
import { movePoint } from '../../shared/deform/point.ts'
import { parallelEye, parallelBack } from '../../shared/view-position.ts'
import { atmosphereSlots } from '../light/slots.ts'
import { figureSlots, probeLobes, type ProbeAxis } from './slots.ts'
import { clipTransform, figureModel, figureNormals, figureTint, figureOpacity } from '../../shared/slots.ts'
import { instance } from '../../shared/instances.ts'
import { panelOffset } from '../../shared/cloth.ts'
import { Discard, float, Fn, attribute, dot, mat3, mix, screenCoordinate, varying, vec3, vec4 } from 'three/tsl'
import type { TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput, ShaderSource } from '@automataframework/core/render'
import { bayerThreshold } from '@automataframework/core/render'
import { boneRows, skinMatrix, priorVertex, movingVertex } from '../../shared/skin.ts'
import type { Settings } from '../../painted/light.ts'
import { paintInput, paintedInput, surfaceLight, vertexFeatures, vertexLighting } from '../../painted/light.ts'
import { unitDirection, encodeRetro, filmOutputs } from '../light/light.ts'
import { lightingInputs, litInputs, type Rows, type Scalar, type Triple } from '../light/inputs.ts'

export const figureInputs: readonly ShaderInput[] = [
  ...litInputs,
  { name: boneRows.name, type: boneRows.type, length: boneRows.length! },
  { name: 'cloth', type: 'texture' },
  { name: 'offsets', type: 'texture' },
] as const
export function figureVertex(
  context: ShaderContext,
  splat: boolean,
  point?: ReturnType<typeof import('../../shared/splat-rows.ts').indexedSplat>,
) {
  const { input, choice } = context
  const data = lightingInputs(context),
    { draw } = data
  const skin = skinMatrix(
    input('boneRows') as unknown as UniformArrayNode<'vec4'>,
    point?.joints ?? attribute<'uvec4'>('joints', 'uvec4'),
    point?.weights ?? attribute<'vec4'>('weights', 'vec4'),
  )
  const delta = panelOffset(input, splat, point?.order)
  const box = instance(choice)
  const model = box ? box.model : figureModel(draw),
    transform = clipTransform(draw)
  const place = point?.centre ?? attribute<'vec3'>(splat ? 'centre' : 'position', 'vec3')
  const normalAtRest = splat ? () => restNormal(point?.axes) : undefined
  const moved = movePoint(context, () => place, skin, splat, point?.order, normalAtRest)
  const placed = box
    ? model.mul(vec4(place, 1))
    : model.mul((moved ? vec4(moved.position, 1) : skin.mul(vec4(place, 1))).add(vec4(delta, 0)))
  const normals = box ? box.normals : figureNormals(draw).mul(mat3(skin))
  const movedNormal = moved ? figureNormals(draw).mul(moved.normal) : undefined
  const rest = growVertex(context, placed, () => movedNormal ?? normals.mul(attribute<'vec3'>('normal', 'vec3')))
  const previous = box || moved ? rest : priorVertex(context, skin, place, delta, rest, draw)
  const { world, priorPoint } = windSway(rest, { context, height: place.y, plant: box?.wind, previous })
  return {
    data,
    box,
    vertexPoint: world.xyz,
    priorPoint,
    world: varying(world.xyz),
    position: transform.mul(world),
    normals,
    movedNormal,
    projection: transform.mul(model).mul(skin),
  }
}

export const figureAmbient = (draw: Rows, normal: Triple) => {
  const lobe = (axis: ProbeAxis, weight: Scalar) => {
    const lobes = probeLobes(draw, axis)
    return weight.lessThan(0).select(lobes.negative, lobes.positive).mul(weight).mul(weight)
  }
  return lobe('x', normal.x).add(lobe('y', normal.y)).add(lobe('z', normal.z)).mul(figureSlots(draw).daylight)
}

export const barkGrain = Fn(([lit, world]: [Triple, Triple]) => {
  const ridge = world.x
    .mul(86)
    .add(world.z.mul(61))
    .add(world.y.mul(4).add(world.x.mul(18)).sin().mul(1.2))
  const grain = ridge
    .sin()
    .mul(0.095)
    .add(1)
    .add(ridge.mul(2.3).add(world.y.mul(9)).sin().mul(0.045))
  return mix(vec3(dot(lit, vec3(0.25, 0.65, 0.1))), lit, 0.3).mul(grain)
})
export function figureColour(
  data: Settings,
  world: Triple,
  axis: Triple,
  pigment: Triple,
  bark: boolean,
  unlit: boolean,
  finish?: ReturnType<typeof import('../../shared/sprite/quad.ts').spriteFinish>,
  orthographic = false,
  rough?: Scalar,
) {
  const { draw } = data
  const figure = figureSlots(draw)
  const air = atmosphereSlots(draw)
  const eye = orthographic ? parallelEye({ projection: clipTransform(draw), eye: air.eye }, world) : air.eye
  Discard(air.ditherFade.greaterThan(bayerThreshold(screenCoordinate.xy)))
  if (unlit) return encodeRetro(data, pigment, figureOpacity(draw), world, eye, air.fog, air.lowSun)
  const normal = unitDirection(axis).toVar()
  const light = surfaceLight(data, world, normal, figureAmbient(draw, normal), figure.sunWeight).add(figure.glow)
  const reflected = rough
    ? light
        .mul(normal.dot(eye.sub(world).normalize()).abs().oneMinus().pow(3))
        .mul(float(0.52).sub(rough))
        .mul(0.25)
    : undefined
  const lit = (finish ? light.mul(finish.pigment).add(finish.emission) : light.mul(pigment)).toVar()
  if (reflected) lit.addAssign(reflected)
  const colour = bark ? figure.bark.greaterThan(0).select(barkGrain(lit, world), lit) : lit
  return encodeRetro(data, colour, figureOpacity(draw), world, eye, air.fog, air.lowSun)
}
export const buildRetroMesh: Pick<ShaderSource, 'features' | 'inputs' | 'build'> = {
  features: [
    'PIXEL_GRID',
    ...vertexFeatures,
    'ORTHOGRAPHIC',
    'DEPTH_ONLY',
    'UNLIT',
    'INSTANCES',
    'LATE',
    'CARD',
    'CLOUD_SHADOW',
  ],
  inputs: [...figureInputs, pixelInput, paintedInput, paintInput, { name: 'picture', type: 'texture' }],
  build(context) {
    const { position, data, world, vertexPoint, priorPoint, normals, movedNormal, box } = figureVertex(context, false)
    if (context.choice.features.includes('DEPTH_ONLY')) return { position, colour: vec4(0) }
    const normal = movedNormal ?? normals.mul(attribute<'vec3'>('normal', 'vec3'))
    const axis = varying(normal)
    const view = (point: Triple) =>
      context.choice.features.includes('ORTHOGRAPHIC')
        ? parallelBack(clipTransform(data.draw))
        : atmosphereSlots(data.draw).eye.sub(point)
    const fade = context.choice.features.includes('CARD') ? glancingFade(normal, view(vertexPoint)) : undefined
    const uv = warp(position, context)
    const pigment = varying(box ? box.tint : attribute<'vec3'>('tint', 'vec3').mul(figureTint(data.draw)))
    const albedo = context.choice.features.includes('SCREEN_ALBEDO') ? vec3(0).toVar() : undefined
    const fragment = Fn(() => {
      const texel = (context.input('picture') as TextureNode).sample(uv).toVar()
      const late = context.choice.features.includes('LATE')
      if (!late) Discard(figureSlots(data.draw).cutout.greaterThan(0).and(texel.a.lessThan(0.5)))
      if (context.choice.features.includes('PASS_COLOUR')) return overlayColour(context, axis, () => view(world))
      const surface = layerOverlays(context, pigment.mul(texel.rgb))
      albedo?.assign(surface.base)
      const colour = figureColour(
        vertexLighting(data, context.choice.features, vertexPoint, normal),
        world,
        axis,
        surface.base,
        true,
        context.choice.features.includes('UNLIT'),
        undefined,
        context.choice.features.includes('ORTHOGRAPHIC'),
        surface.rough,
      )
      if (fade) return vec4(colour.rgb, colour.a.mul(texel.a).mul(fade))
      return late ? vec4(colour.rgb, colour.a.mul(texel.a)) : colour
    })()
    const prior = movingVertex(context) ? varying(priorPoint) : world
    const outputs = { ...filmOutputs(context, data, world, axis, fragment, undefined, prior), ...box?.outputs }
    return { position, priorPoint, colour: fragment, albedo, outputs }
  },
}
