import { int, ivec2, mat4, textureLoad, textureSize } from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderContext } from '@automataframework/core/render'

export type Scalar = Node<'float'>
export type Pair = Node<'vec2'>
export type Triple = Node<'vec3'>
export type Row = Node<'vec4'>
export type Rows = (index: number | Node<'int'>) => Row
export type Records = (index: Node<'int'>) => Row

export const rows = (input: ShaderContext['input'], name: string): Rows => {
  const data = input(name) as unknown as UniformArrayNode<'vec4'>
  return (index) => data.element(index) as unknown as Row
}
export const matrixAt = (read: Rows, start: number) =>
  mat4(read(start), read(start + 1), read(start + 2), read(start + 3))

export const recordAt =
  (picture: TextureNode): Records =>
  (index) => {
    const width = int(textureSize(picture, int(0)).x)
    return textureLoad(picture, ivec2(index.mod(width), index.div(width)))
  }

export const clothOffset = (read: Records, particles: Row, influence: Row) => {
  const part = (axis: 'x' | 'y' | 'z' | 'w') => read(int(particles[axis])).xyz.mul(influence[axis])
  return part('x').add(part('y')).add(part('z')).add(part('w'))
}
