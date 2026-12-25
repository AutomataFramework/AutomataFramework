import { rawInputs, displayColour } from '../shared/raw.ts'
import { clothInputs, panelOffset } from '../shared/cloth.ts'
import { Discard, Fn, If, attribute, mat3, varying, varyingProperty, vec2, vec4 } from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import { behindScene } from '../shared/fade.ts'
import { retroLight } from '../shared/light.ts'
import { boneRows, skinMatrix } from '../shared/skin.ts'
import {
  shortestFirst,
  splatAxis,
  splatCovers,
  splatEllipse,
  splatExtent,
  splatInView,
  splatNormal,
  splatSlope,
} from '../shared/splat.ts'

type Vector3 = Node<'vec3'>
/** A cloud of splats in the plain look, each one a solid ellipse. Its light goes to alpha, as for a mesh. */
export const plainSplat: ShaderSource = {
  name: 'plain splat',
  features: ['FADED', 'SKINNED', 'CLOTH', 'UNLIT', 'RAW'],
  parameters: [],
  inputs: [
    { name: 'transform', type: 'mat4' },
    { name: 'normals', type: 'mat4' },
    { name: 'tint', type: 'vec3' },
    { name: 'light', type: 'vec4' },
    { name: 'surface', type: 'vec2' },
    { name: 'pixel', type: 'vec2' },
    { name: 'sceneDepth', type: 'depth', feature: 'FADED' },
    boneRows,
    ...clothInputs,
    ...rawInputs,
  ],
  build({ input, choice }) {
    const skinned = choice.features.includes('SKINNED')
    const place = varyingProperty('vec2', 'place')
    const lit = varyingProperty('float', 'lit')
    const position = Fn(() => {
      const transform = input('transform') as Node<'mat4'>
      const centre = vec4(attribute<'vec3'>('centre', 'vec3'), 1)
      const raw = mat3(
        attribute<'vec3'>('axisA', 'vec3'),
        attribute<'vec3'>('axisB', 'vec3'),
        attribute<'vec3'>('axisC', 'vec3'),
      )
      const skin =
        skinned &&
        skinMatrix(
          input('boneRows') as unknown as UniformArrayNode<'vec4'>,
          attribute<'uvec4'>('joints', 'uvec4'),
          attribute<'vec4'>('weights', 'vec4'),
        ).toVar()
      const axes = (skin ? shortestFirst(mat3(skin).mul(raw)) : raw).toVar()
      const axis = (index: number) => splatAxis(axes, index)
      const posed = skin ? skin.mul(centre) : centre
      const dressed = choice.features.includes('CLOTH') ? posed.add(vec4(panelOffset(input, true), 0)) : posed
      const middle = transform.mul(dressed).toVar()
      const result = vec4(2, 2, 2, 1).toVar()
      place.assign(vec2(0))
      lit.assign(0)
      If(splatInView(middle), () => {
        const slope = (index: number) => splatSlope(transform.mul(vec4(axis(index), 0)), middle).toVar()
        const slopes = [slope(0), slope(1), slope(2)] as const
        const ellipse = splatEllipse(...slopes, middle.w, input('pixel') as Node<'vec2'>).toVar()
        const corner = attribute<'vec3'>('position', 'vec3').xy.mul(splatExtent).toVar()
        const offset = vec2(ellipse.x.mul(corner.x), ellipse.y.mul(corner.x).add(ellipse.z.mul(corner.y)))
        const normal = splatNormal(
          [axis(0), axis(1), axis(2)],
          [slopes[1], slopes[2]],
          mat3(input('normals') as Node<'mat4'>),
        )
        place.assign(corner)
        if (choice.features.includes('RAW') || choice.features.includes('UNLIT')) lit.assign(1)
        else lit.assign(retroLight(normal, input('light') as Node<'vec4'>, input('surface') as Node<'vec2'>))
        result.assign(middle.add(vec4(offset, 0, 0)))
      })
      return result
    })()
    const pigment = varying(attribute<'vec4'>('tint', 'vec4'))
    const clip = varying(position)
    const colour = Fn(() => {
      if (choice.features.includes('FADED')) Discard(behindScene(input('sceneDepth') as TextureNode, clip))
      Discard(splatCovers(pigment.a, place).not())
      if (choice.features.includes('RAW'))
        return displayColour(input, clip, vec4(pigment.rgb.mul(input('tint') as Vector3), 1))
      return vec4(pigment.rgb.mul(input('tint') as Vector3), lit)
    })()
    return { position, colour }
  },
}
