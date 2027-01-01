import { growVertex } from '../geometry/grow.ts'
import { attribute, Fn, mat3, mat4, transpose, vec4 } from 'three/tsl'
import type { Node, UniformArrayNode } from 'three/webgpu'
import { jointLimit } from '../../geometry/rows.ts'
import type { ShaderContext, ShaderInput } from '@automataframework/core/render'

export const movingVertex = ({ choice }: ShaderContext) =>
  choice.features.includes('WIND') || choice.features.includes('MOTION_MODEL')

export function priorVertex(
  context: ShaderContext,
  skin: Node<'mat4'>,
  place: Node<'vec3'>,
  delta: Node<'vec3'>,
  rest: Node<'vec4'>,
) {
  if (!context.choice.features.includes('MOTION_MODEL')) return rest
  const previous = context.input('priorModel') as Node<'mat4'>
  return priorPose(context, previous, skin, vec4(place, 1), delta)
}

export function priorPose(
  context: ShaderContext,
  previous: Node<'mat4'>,
  joints: Node<'mat4'>,
  place: Node<'vec4'>,
  delta?: Node<'vec3'>,
) {
  const point = delta ? previous.mul(joints.mul(place).add(vec4(delta, 0))) : previous.mul(joints).mul(place)
  return growVertex(context, point, () =>
    mat3(previous).inverse().transpose().mul(mat3(joints)).mul(attribute<'vec3'>('normal', 'vec3')),
  )
}

/** Three rows for each joint: the upper part of its matrix, row by row. */
export const boneRows = {
  name: 'boneRows',
  type: 'vec4',
  length: jointLimit * 3,
  feature: 'SKINNED',
} satisfies ShaderInput

/** Blends the matrices of the four joints that hold a point. */
export const skinMatrix = (rows: UniformArrayNode<'vec4'>, joints: Node<'uvec4'>, weights: Node<'vec4'>) =>
  Fn(() => {
    const first = joints.mul(3).toVar()
    const row = (offset: number) => {
      const part = (channel: 'x' | 'y' | 'z' | 'w') =>
        (rows.element(first[channel].add(offset)) as unknown as Node<'vec4'>).mul(weights[channel])
      return part('x').add(part('y')).add(part('z')).add(part('w'))
    }
    return transpose(mat4(row(0), row(1), row(2), vec4(0, 0, 0, 1)))
  })()
