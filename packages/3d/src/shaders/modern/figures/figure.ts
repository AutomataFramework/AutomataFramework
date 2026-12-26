import { instance } from '../../shared/instances.ts'
import { panelOffset } from '../../shared/cloth.ts'
import { attribute, float, length, mat3, normalize, varying, vec3, vec4 } from 'three/tsl'
import type { UniformArrayNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput, ShaderSource } from '@automataframework/core/render'
import { boneRows, skinMatrix } from '../../shared/skin.ts'
import { matrixAt, type Rows, type Triple } from '../../shared/records.ts'
import { imageAt, pictures } from '../frame/frame.ts'
import { modernLighting, illuminateModern } from '../lighting/light.ts'
import { shadowResult, forwardInputs, lightLimit, projection, surfaceResult } from '../forward/surface.ts'

export const figureBindings: readonly ShaderInput[] = [
  ...forwardInputs,
  ...pictures('cloth', 'offsets'),
  { name: 'boneRows', type: 'vec4', length: boneRows.length! },
  { name: 'priorRows', type: 'vec4', length: boneRows.length!, feature: 'HDR' },
] as const
export function pose(context: ShaderContext, splat: boolean) {
  const { input, choice } = context
  const data = modernLighting(context),
    { draw } = data
  const skin = (name: string) =>
    skinMatrix(
      input(name) as unknown as UniformArrayNode<'vec4'>,
      attribute<'uvec4'>('joints', 'uvec4'),
      attribute<'vec4'>('weights', 'vec4'),
    )
  const matrix = skin('boneRows')
  const delta = panelOffset(input, splat)
  const box = instance(choice)
  const model = box ? box.model : matrixAt(draw, 20)
  const place = vec4(attribute<'vec3'>(splat ? 'centre' : 'position', 'vec3'), 1)
  const world = box ? model.mul(place) : model.mul(matrix.mul(place).add(vec4(delta, 0)))
  const prior = !box && choice.features.includes('HDR') ? matrixAt(draw, 28).mul(skin('priorRows')).mul(place) : world
  const view = projection(context, data)
  const normals = box ? box.normals : mat3(draw(4).xyz, draw(5).xyz, draw(6).xyz).mul(mat3(matrix))
  return {
    data,
    box,
    point: varying(world.xyz),
    prior: varying(prior.xyz),
    position: view.mul(world),
    normals,
    transform: view.mul(model).mul(matrix),
  }
}

export function probeLight(draw: Rows, axis: Triple) {
  const { x, y, z } = axis.div(length(axis).max(0.000001))
  const first = draw(12).rgb.mul(y).add(draw(13).rgb.mul(z)).add(draw(14).rgb.mul(x))
  const second = draw(15).rgb.mul(x).mul(y).add(draw(16).rgb.mul(y).mul(z)).add(draw(19).rgb.mul(x).mul(z))
  const polar = draw(18).rgb.mul(0.31539156).mul(z.mul(z).mul(3).sub(1))
  const equator = draw(7)
    .rgb.mul(0.54627422)
    .mul(x.mul(x).sub(y.mul(y)))
  const ambient = draw(11)
    .rgb.mul(0.28209479)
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
  splat: boolean,
  finish?: ReturnType<typeof import('../../shared/sprite.ts').spriteFinish>,
) {
  const { data, point, prior } = vertex,
    { draw, lights } = data
  const normal = normalize(axis)
  if (context.choice.features.includes('UNLIT'))
    return surfaceResult(context, data, { point, prior, normal, rough: float(0), colour: base, alpha: draw(10).w })
  const sky = splat ? draw(11).w : float(0)
  const lit = illuminateModern(data, {
    point,
    normal,
    base: finish?.pigment ?? base,
    ambient: probeLight(draw, axis),
    sky,
  })
  const through = base.mul(draw(12).w).mul(normal.y.negate().max(0)).mul(lights(20).w)
  const rough = splat ? draw(12).w.greaterThan(0).select(float(0), float(0.52)) : float(0.52)
  return surfaceResult(context, data, {
    point,
    prior,
    normal,
    rough: finish?.rough ?? rough,
    colour: finish ? lit.add(finish.emission) : splat ? lit.add(through) : lit,
    alpha: draw(10).w,
  })
}
export const modernMesh: ShaderSource = {
  name: 'modern mesh',
  features: ['DEBAND', 'DEPTH_ONLY', 'HDR', 'UNLIT', 'INSTANCES'],
  parameters: lightLimit,
  inputs: [...figureBindings, ...pictures('picture')],
  build(context) {
    const vertex = pose(context, false),
      { position, normals, data, box } = vertex
    if (context.choice.features.includes('DEPTH_ONLY')) return shadowResult(position)
    const axis = varying(normals.mul(attribute<'vec3'>('normal', 'vec3')))
    const uv = varying(attribute<'vec2'>('coordinates', 'vec2'))
    const pigment = varying(box ? box.tint : attribute<'vec3'>('tint', 'vec3').mul(data.draw(8).rgb))
    const base = imageAt(context.input, 'picture').sample(uv).rgb.mul(pigment)
    const result = figureResult(context, vertex, axis, base, false)
    if (box) return { position, ...result, outputs: { ...result.outputs, ...box.outputs } }
    return { position, ...result }
  },
}
