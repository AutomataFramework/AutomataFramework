import { rawInputs, displayColour } from './raw.ts'
import { clothInputs, panelOffset } from '../shared/cloth.ts'
import { Discard, Fn, If, dot, attribute, mat3, varying, vec4 } from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import { behindScene } from '../shared/fade.ts'
import { retroLight } from '../shared/light.ts'
import { boneRows, skinMatrix } from '../shared/skin.ts'
import { splatCovers } from '../splat/footprint.ts'
import { splatAxis, splatAxes, splatVertex } from '../splat/splat.ts'

/** Puts the shortest axis first after a skin bent them. The three columns are the axes, in an order that keeps their turn. */
export const shortestFirst = Fn(([axes]: [Node<'mat3'>]) => {
  const [first, second, third] = [splatAxis(axes, 0).toVar(), splatAxis(axes, 1).toVar(), splatAxis(axes, 2).toVar()]
  const [a, b, c] = [dot(first, first).toVar(), dot(second, second).toVar(), dot(third, third).toVar()]
  const sorted = mat3(first, second, third).toVar()
  If(b.lessThan(a).and(b.lessThanEqual(c)), () => {
    sorted.assign(mat3(second, third, first))
  }).ElseIf(c.lessThan(a), () => {
    sorted.assign(mat3(third, first, second))
  })
  return sorted
})

type Vector3 = Node<'vec3'>
/** A cloud of splats in the plain look, each one a solid ellipse. Its light goes to alpha, as for a mesh. */
export const plainSplat: ShaderSource = {
  name: 'plain splat',
  features: ['ORTHOGRAPHIC', 'FADED', 'SKINNED', 'CLOTH', 'UNLIT', 'RAW'],
  parameters: [],
  inputs: [
    { name: 'transform', type: 'mat4' },
    { name: 'normals', type: 'mat4' },
    { name: 'tint', type: 'vec3' },
    { name: 'light', type: 'vec4' },
    { name: 'surface', type: 'vec2' },
    { name: 'splatSettings', type: 'vec4' },
    { name: 'sceneDepth', type: 'depth', feature: 'FADED' },
    boneRows,
    ...clothInputs,
    ...rawInputs,
  ],
  build({ input, choice }) {
    const skinned = choice.features.includes('SKINNED')
    const transform = input('transform') as Node<'mat4'>
    const centre = vec4(attribute<'vec3'>('centre', 'vec3'), 1)
    const raw = splatAxes()
    const skin =
      skinned &&
      skinMatrix(
        input('boneRows') as unknown as UniformArrayNode<'vec4'>,
        attribute<'uvec4'>('joints', 'uvec4'),
        attribute<'vec4'>('weights', 'vec4'),
      )
    const axes = skin ? shortestFirst(mat3(skin).mul(raw)) : raw
    const posed = skin ? skin.mul(centre) : centre
    const dressed = choice.features.includes('CLOTH') ? posed.add(vec4(panelOffset(input, true), 0)) : posed
    const settings = input('splatSettings') as Node<'vec4'>
    const { position, axis, local, filter } = splatVertex(
      transform.mul(dressed),
      transform,
      mat3(input('normals') as Node<'mat4'>),
      { settings, axes },
      choice.features.includes('ORTHOGRAPHIC'),
    )
    const pigment = varying(attribute<'vec4'>('tint', 'vec4'))
    const clip = varying(position)
    const colour = Fn(() => {
      if (choice.features.includes('FADED')) Discard(behindScene(input('sceneDepth') as TextureNode, clip))
      Discard(splatCovers(local, pigment.a, filter).not())
      if (choice.features.includes('RAW'))
        return displayColour(input, clip, vec4(pigment.rgb.mul(input('tint') as Vector3), 1))
      const lit = choice.features.includes('UNLIT')
        ? 1
        : retroLight(axis, input('light') as Node<'vec4'>, input('surface') as Node<'vec2'>)
      return vec4(pigment.rgb.mul(input('tint') as Vector3), lit)
    })()
    return { position, colour }
  },
}
