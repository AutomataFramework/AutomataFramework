import { instanceIndex, int, vertexIndex } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput } from '@automataframework/core/render'
import { recordAt, type Records, type Row } from './records.ts'

export const clothOffset = (read: Records, particles: Row, influence: Row) => {
  const part = (axis: 'x' | 'y' | 'z' | 'w') => read(int(particles[axis])).xyz.mul(influence[axis])
  return part('x').add(part('y')).add(part('z')).add(part('w'))
}

export const clothInputs: readonly ShaderInput[] = [
  { name: 'cloth', type: 'texture', feature: 'CLOTH' },
  { name: 'offsets', type: 'texture', feature: 'CLOTH' },
] as const

/** A finished panel has two records per point, particle indices followed by their weights. */
export function panelOffset(
  input: ShaderContext['input'],
  splat: boolean,
  order: import('three/webgpu').Node<'uint'> = instanceIndex,
) {
  const cloth = recordAt(input('cloth') as TextureNode)
  const index = int(splat ? order : vertexIndex).mul(2)
  return clothOffset(recordAt(input('offsets') as TextureNode), cloth(index), cloth(index.add(1)))
}
