import {
  attribute,
  float,
  instanceIndex,
  int,
  length,
  mat3,
  normalize,
  varying,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import type { UniformArrayNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput, ShaderSource } from '@automataframework/core/render'
import { boneRows, skinMatrix } from '../../shared/skin.ts'
import { clothOffset, matrixAt, recordAt, type Rows, type Triple } from '../../shared/records.ts'
import { imageAt, pictures } from '../frame/frame.ts'
import { modernLighting, illuminateModern } from '../lighting/light.ts'
import { forwardInputs, lightLimit, projection, surfaceResult } from '../forward/surface.ts'

export const figureBindings: readonly ShaderInput[] = [
  ...forwardInputs,
  ...pictures('cloth', 'offsets'),
  { name: 'boneRows', type: 'vec4', length: boneRows.length! },
  { name: 'priorRows', type: 'vec4', length: boneRows.length!, feature: 'HDR' },
]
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
  const cloth = recordAt(imageAt(input, 'cloth'))
  const index = int(splat ? instanceIndex : vertexIndex).mul(2)
  const delta = clothOffset(recordAt(imageAt(input, 'offsets')), cloth(index), cloth(index.add(1)))
  const model = matrixAt(draw, 20)
  const place = vec4(attribute<'vec3'>(splat ? 'centre' : 'position', 'vec3'), 1)
  const world = model.mul(matrix.mul(place).add(vec4(delta, 0)))
  const prior = choice.features.includes('HDR') ? matrixAt(draw, 28).mul(skin('priorRows')).mul(place) : world
  const view = projection(context, data)
  const normals = mat3(draw(4).xyz, draw(5).xyz, draw(6).xyz).mul(mat3(matrix))
  return {
    data,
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
  vertex: ReturnType<typeof pose>,
  axis: Triple,
  base: Triple,
  splat: boolean,
) {
  const { data, point, prior } = vertex,
    { draw, lights } = data
  const normal = normalize(axis)
  const sky = splat ? draw(11).w : float(0)
  const lit = illuminateModern(data, {
    point,
    normal,
    base,
    ambient: probeLight(draw, axis),
    sky,
  })
  const through = base.mul(draw(12).w).mul(normal.y.negate().max(0)).mul(lights(20).w)
  const rough = splat ? draw(12).w.greaterThan(0).select(float(0), float(0.52)) : float(0.52)
  return surfaceResult(context, data, {
    point,
    prior,
    normal,
    rough,
    colour: splat ? lit.add(through) : lit,
    alpha: draw(10).w,
  })
}
export const modernMesh: ShaderSource = {
  name: 'modern mesh',
  features: ['DEPTH_ONLY', 'HDR'],
  parameters: lightLimit,
  inputs: [...figureBindings, ...pictures('picture')],
  build(context) {
    const vertex = pose(context, false),
      { position, normals, data } = vertex
    if (context.choice.features.includes('DEPTH_ONLY')) return { position, colour: vec4(0) }
    const axis = varying(normals.mul(attribute<'vec3'>('normal', 'vec3')))
    const uv = varying(attribute<'vec2'>('coordinates', 'vec2'))
    const pigment = varying(attribute<'vec3'>('tint', 'vec3').mul(data.draw(8).rgb))
    const base = imageAt(context.input, 'picture').sample(uv).rgb.mul(pigment)
    return { position, ...figureResult(context, vertex, axis, base, false) }
  },
}
