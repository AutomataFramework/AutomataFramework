import { layerOverlays } from '../figure-surface/overlays.ts'
import { movePoint } from '../shared/deform/point.ts'
import { rawInputs, displayColour } from './raw.ts'
import { clothInputs, panelOffset } from '../shared/cloth.ts'
import { Discard, Fn, If, dot, attribute, mat3, varying, vec4 } from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import { behindScene } from '../shared/fade.ts'
import { retroLight } from '../shared/light.ts'
import { boneRows, skinMatrix } from '../shared/skin.ts'
import { indexedSplat, levelMask, rowInputs } from '../shared/splat-rows.ts'
import { splatColour } from '../splat/footprint.ts'
import { restNormal, splatAxis, splatAxes, splatVertex } from '../splat/splat.ts'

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
/** Plain stores solid light in alpha and blends the lit pigment of translucent ellipses. */
export const plainSplat: ShaderSource = {
  name: 'plain splat',
  features: ['ROWS', 'SORTED', 'ORTHOGRAPHIC', 'FADED', 'SKINNED', 'CLOTH', 'UNLIT', 'RAW'],
  parameters: [],
  inputs: [
    ...rowInputs,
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
  build(context) {
    const { input, choice } = context
    const point = indexedSplat(context)
    const mask = levelMask(context, point)
    const skinned = choice.features.includes('SKINNED')
    const transform = input('transform') as Node<'mat4'>
    const centre = vec4(point?.centre ?? attribute<'vec3'>('centre', 'vec3'), 1)
    const raw = point?.axes ?? splatAxes()
    const skin =
      skinned &&
      skinMatrix(
        input('boneRows') as unknown as UniformArrayNode<'vec4'>,
        point?.joints ?? attribute<'uvec4'>('joints', 'uvec4'),
        point?.weights ?? attribute<'vec4'>('weights', 'vec4'),
      )
    const axes = skin ? shortestFirst(mat3(skin).mul(raw)) : raw
    const moved = skin
      ? movePoint(
          context,
          () => centre.xyz,
          skin,
          true,
          point?.order,
          () => restNormal(raw),
        )
      : undefined
    const posed = moved ? vec4(moved.position, 1) : skin ? skin.mul(centre) : centre
    const dressed = choice.features.includes('CLOTH')
      ? posed.add(vec4(panelOffset(input, true, point?.order), 0))
      : posed
    const settings = input('splatSettings') as Node<'vec4'>
    const normals = mat3(input('normals') as Node<'mat4'>)
    const { position, axis, local, filter } = splatVertex(
      transform.mul(dressed),
      transform,
      normals,
      { settings, axes },
      choice.features.includes('ORTHOGRAPHIC'),
      false,
      point,
      moved && normals.mul(moved.normal),
    )
    const pigment = varying(point?.tint ?? attribute<'vec4'>('tint', 'vec4'))
    const clip = varying(position)
    const colour = Fn(() => {
      if (choice.features.includes('FADED')) Discard(behindScene(input('sceneDepth') as TextureNode, clip))
      const finish = splatColour(local, pigment.a, filter, mask, point?.sorted)
      if (choice.features.includes('RAW'))
        return displayColour(
          input,
          clip,
          vec4(layerOverlays(context, pigment.rgb.mul(input('tint') as Vector3)).base, 1),
        )
      const lit = choice.features.includes('UNLIT')
        ? 1
        : retroLight(axis, input('light') as Node<'vec4'>, input('surface') as Node<'vec2'>)
      return finish(vec4(layerOverlays(context, pigment.rgb.mul(input('tint') as Vector3)).base, lit), true)
    })()
    return { position, colour }
  },
}
