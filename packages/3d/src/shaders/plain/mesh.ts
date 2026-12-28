import { layerOverlays } from '../figure-surface/overlays.ts'
import { movePoint } from '../shared/deform/point.ts'
import { instance } from '../shared/instances.ts'
import { rawInputs, displayColour } from './raw.ts'
import { clothInputs, panelOffset } from '../shared/cloth.ts'
import { Discard, Fn, attribute, mat3, normalize, varying, vec4 } from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import { behindScene } from '../shared/fade.ts'
import { retroLight } from '../shared/light.ts'
import { boneRows, skinMatrix } from '../shared/skin.ts'

/** A model in the plain look. Its light goes to alpha, so that a look can turn it into steps. */
export const plainMesh: ShaderSource = {
  name: 'plain mesh',
  features: ['FADED', 'SKINNED', 'CLOTH', 'UNLIT', 'RAW', 'INSTANCES'],
  parameters: [],
  inputs: [
    { name: 'transform', type: 'mat4' },
    { name: 'normals', type: 'mat4' },
    { name: 'tint', type: 'vec3' },
    { name: 'light', type: 'vec4' },
    { name: 'surface', type: 'vec2' },
    { name: 'picture', type: 'texture' },
    { name: 'sceneDepth', type: 'depth', feature: 'FADED' },
    boneRows,
    ...clothInputs,
    ...rawInputs,
  ],
  build(context) {
    const { input, choice } = context
    const place = vec4(attribute<'vec3'>('position', 'vec3'), 1)
    const normal = attribute<'vec3'>('normal', 'vec3')
    const skin =
      choice.features.includes('SKINNED') &&
      skinMatrix(
        input('boneRows') as unknown as UniformArrayNode<'vec4'>,
        attribute<'uvec4'>('joints', 'uvec4'),
        attribute<'vec4'>('weights', 'vec4'),
      )
    const box = instance(choice)
    const moved = skin ? movePoint(context, () => place.xyz, skin, false) : undefined
    const posed = moved ? vec4(moved.position, 1) : box ? box.model.mul(place) : skin ? skin.mul(place) : place
    const dressed = choice.features.includes('CLOTH') ? posed.add(vec4(panelOffset(input, false), 0)) : posed
    const position = (input('transform') as Node<'mat4'>).mul(dressed)
    // WebGPU used to leave the normals matrix out for a skin, and WebGL2 did not. Both use it here.
    const side = mat3(input('normals') as Node<'mat4'>).mul(
      moved
        ? normalize(moved.normal)
        : box
          ? box.normals.mul(normal)
          : skin
            ? normalize(mat3(skin).mul(normal))
            : normal,
    )
    const direction = varying(side)
    const uv = varying(attribute<'vec2'>('coordinates', 'vec2'))
    const factor = varying(box ? box.tint : attribute<'vec3'>('tint', 'vec3'))
    const clip = varying(position)
    const colour = Fn(() => {
      if (choice.features.includes('FADED')) Discard(behindScene(input('sceneDepth') as TextureNode, clip))
      if (choice.features.includes('RAW') || choice.features.includes('UNLIT')) {
        const picture = (input('picture') as TextureNode).sample(uv)
        const base = vec4(
          layerOverlays(context, (input('tint') as Node<'vec3'>).mul(factor).mul(picture.rgb)).base,
          picture.a,
        )
        if (choice.features.includes('RAW')) return displayColour(input, clip, base)
        Discard(picture.a.lessThan(0.5))
        return vec4(base.rgb, 1)
      }
      const lit = retroLight(normalize(direction), input('light') as Node<'vec4'>, input('surface') as Node<'vec2'>)
      const picture = (input('picture') as TextureNode).sample(uv).rgb
      return vec4(layerOverlays(context, (input('tint') as Node<'vec3'>).mul(factor).mul(picture)).base, lit)
    })()
    return { position, colour, ...(box && !choice.features.includes('RAW') && { outputs: box.outputs }) }
  },
}
