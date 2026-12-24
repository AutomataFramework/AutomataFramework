import { int, ivec2, mat4, textureLoad, textureSize } from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput } from '@automataframework/core/render'

export type Scalar = Node<'float'>
export type Pair = Node<'vec2'>
export type Triple = Node<'vec3'>
export type Row = Node<'vec4'>
export type Rows = (index: number | Node<'int'>) => Row
export type Records = (index: Node<'int'>) => Row

export const drawInputs: readonly ShaderInput[] = [
  { name: 'draw', type: 'vec4', length: 24 },
  { name: 'lights', type: 'vec4', length: 134 },
  { name: 'environment', type: 'texture' },
]
export const litInputs: readonly ShaderInput[] = [...drawInputs, { name: 'shadow', type: 'depth' }]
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

export function lightingInputs(input: ShaderContext['input']) {
  return {
    draw: rows(input, 'draw'),
    lights: rows(input, 'lights'),
    record: recordAt(input('environment') as TextureNode),
    shadow: input('shadow') as TextureNode,
  }
}
export type Lighting = ReturnType<typeof lightingInputs>
