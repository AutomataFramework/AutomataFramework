import type { ShaderContext } from '@automataframework/core/render'
import { attribute, float, varying, uint, textureSize, instanceIndex, int, mat3, uvec4, vec3 } from 'three/tsl'
import type { TextureNode, Node } from 'three/webgpu'
import { recordAt } from './records.ts'

/** Four RGBA records hold the centre, three axes and tint in file order. */
export function splatRows(
  texture: TextureNode,
  order: import('three/webgpu').Node<'uint'> = attribute<'uint'>('order', 'uint'),
) {
  const read = recordAt(texture)
  const start = int(order).mul(4)
  const first = read(start)
  const second = read(start.add(1))
  const third = read(start.add(2))
  return {
    order,
    centre: first.xyz,
    axes: mat3(vec3(first.w, second.xy), vec3(second.zw, third.x), third.yzw),
    tint: read(start.add(3)),
  }
}

export const rowInputs = [
  { name: 'splatTransition', type: 'vec4' },
  { name: 'splatRows', type: 'texture', feature: 'ROWS' },
  { name: 'splatSkin', type: 'texture', feature: 'ROWS' },
] as const

export function indexedSplat({ choice, input }: ShaderContext) {
  if (!choice.features.includes('ROWS')) return
  const sorted = choice.features.includes('SORTED')
  const offset = (input('splatTransition') as Node<'vec4'>).w
  const point = splatRows(input('splatRows') as TextureNode, sorted ? undefined : instanceIndex.add(uint(offset)))
  const texture = input('splatSkin') as TextureNode
  const skin = recordAt(texture)
  // Rigid clouds share one identity skin.
  const start = int(textureSize(texture, int(0)).x)
    .equal(int(2))
    .select(int(0), int(point.order).mul(2))
  return { ...point, sorted, joints: uvec4(skin(start)), weights: skin(start.add(1)) }
}

/** The two clear ranges share a single order. Solid draws carry the same test with a constant row. */
export function levelMask({ input }: ShaderContext, point: ReturnType<typeof indexedSplat>) {
  const span = input('splatTransition') as Node<'vec4'>
  const index = point ? varying(float(point.order).add(0.5)) : float(0)
  return { incoming: index.greaterThanEqual(span.y).and(index.lessThan(span.z)), share: span.x }
}
