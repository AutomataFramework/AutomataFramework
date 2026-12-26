import { instance } from '../../shared/instances.ts'
import { panelOffset } from '../../shared/cloth.ts'
import { Discard, Fn, attribute, dot, mat3, mix, screenCoordinate, varying, vec3, vec4 } from 'three/tsl'
import type { TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput, ShaderSource } from '@automataframework/core/render'
import { bayerThreshold } from '../../shared/bayer.ts'
import { boneRows, skinMatrix } from '../../shared/skin.ts'
import { illuminate, unitDirection, vintageGrade } from '../light/light.ts'
import {
  lightingInputs,
  litInputs,
  matrixAt,
  type Lighting,
  type Rows,
  type Scalar,
  type Triple,
} from '../light/inputs.ts'

export const figureInputs: readonly ShaderInput[] = [
  ...litInputs,
  { name: boneRows.name, type: boneRows.type, length: boneRows.length! },
  { name: 'cloth', type: 'texture' },
  { name: 'offsets', type: 'texture' },
] as const

export function figureVertex({ input, choice }: ShaderContext, splat: boolean) {
  const data = lightingInputs(input),
    { draw } = data
  const skin = skinMatrix(
    input('boneRows') as unknown as UniformArrayNode<'vec4'>,
    attribute<'uvec4'>('joints', 'uvec4'),
    attribute<'vec4'>('weights', 'vec4'),
  )
  const delta = panelOffset(input, splat)
  const box = instance(choice)
  const model = box ? box.model : matrixAt(draw, 20),
    transform = matrixAt(draw, 0)
  const place = attribute<'vec3'>(splat ? 'centre' : 'position', 'vec3')
  const world = box ? model.mul(vec4(place, 1)) : model.mul(skin.mul(vec4(place, 1)).add(vec4(delta, 0)))
  const normals = box ? box.normals : mat3(draw(4).xyz, draw(5).xyz, draw(6).xyz).mul(mat3(skin))
  return {
    data,
    box,
    world: varying(world.xyz),
    position: transform.mul(world),
    normals,
    projection: transform.mul(model).mul(skin),
  }
}

export const figureAmbient = (draw: Rows, normal: Triple) => {
  const lobe = (index: number, weight: Scalar) =>
    weight
      .lessThan(0)
      .select(draw(index + 1).rgb, draw(index).rgb)
      .mul(weight)
      .mul(weight)
  return lobe(11, normal.x).add(lobe(13, normal.y)).add(lobe(15, normal.z)).mul(draw(10).rgb)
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
  data: Lighting,
  world: Triple,
  axis: Triple,
  pigment: Triple,
  bark: boolean,
  unlit: boolean,
  finish?: ReturnType<typeof import('../../shared/sprite.ts').spriteFinish>,
) {
  const { draw } = data
  Discard(draw(9).z.greaterThan(bayerThreshold(screenCoordinate.xy)))
  if (unlit) return vec4(vintageGrade(pigment, world, draw(18).xyz, draw(19), draw(9).w), draw(10).w)
  const normal = unitDirection(axis).toVar()
  const light = illuminate(data, world, normal, figureAmbient(draw, normal), draw(7).x).add(draw(7).y)
  const lit = (finish ? light.mul(finish.pigment).add(finish.emission) : light.mul(pigment)).toVar()
  const colour = bark ? draw(9).y.greaterThan(0).select(barkGrain(lit, world), lit) : lit
  return vec4(vintageGrade(colour, world, draw(18).xyz, draw(19), draw(9).w), draw(10).w)
}
export const vintageMesh: ShaderSource = {
  name: 'vintage mesh',
  features: ['DEPTH_ONLY', 'UNLIT', 'INSTANCES'],
  parameters: [],
  inputs: [...figureInputs, { name: 'picture', type: 'texture' }],
  build(context) {
    const { position, data, world, normals, box } = figureVertex(context, false)
    if (context.choice.features.includes('DEPTH_ONLY')) return { position, colour: vec4(0) }
    const axis = varying(normals.mul(attribute<'vec3'>('normal', 'vec3')))
    const uv = varying(attribute<'vec2'>('coordinates', 'vec2'))
    const pigment = varying(box ? box.tint : attribute<'vec3'>('tint', 'vec3').mul(data.draw(8).rgb))
    return {
      position,
      ...(box && { outputs: box.outputs }),
      colour: Fn(() => {
        const texel = (context.input('picture') as TextureNode).sample(uv).toVar()
        Discard(data.draw(7).z.greaterThan(0).and(texel.a.lessThan(0.5)))
        return figureColour(data, world, axis, pigment.mul(texel.rgb), true, context.choice.features.includes('UNLIT'))
      })(),
    }
  },
}
