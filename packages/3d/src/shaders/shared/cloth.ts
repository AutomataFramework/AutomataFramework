import { storage, instanceIndex, int, vertexIndex } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput, ShaderSource } from '@automataframework/core/render'
import { recordAt, type Records, type Row } from './records.ts'
import type { SheetRows } from '../../geometry/sheet.ts'
import { attachment } from '../../geometry/attachment.ts'

const readers = attachment<ShaderContext['input'], Records>()
const variants = attachment<SheetRows, Map<ShaderSource, ShaderSource>>()
const bases = attachment<ShaderSource, ShaderSource>()
export function sheetBase(source: ShaderSource) {
  return bases.get(source) ?? source
}
export function withSheet(source: ShaderSource, sheet?: SheetRows) {
  if (!sheet) return source
  const cache = variants.get(sheet) ?? new Map<ShaderSource, ShaderSource>()
  variants.set(sheet, cache)
  const held = cache.get(source)
  if (held) return held
  const variant: ShaderSource = {
    ...source,
    get inputs() {
      return source.inputs
    },
    name: source.name + ' sheet ' + sheet.slot,
    build(context) {
      const data = storage(sheet.attribute, 'vec4').toReadOnly()
      const input: ShaderContext['input'] = (name) => context.input(name)
      readers.set(input, (index) => data.element(index))
      return source.build({ ...context, input })
    },
  }
  bases.set(variant, source)
  cache.set(source, variant)
  return variant
}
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
  const base = recordAt(input('offsets') as TextureNode)
  const sheet = readers.get(input)
  return clothOffset(sheet ? (row) => base(row).add(sheet(row)) : base, cloth(index), cloth(index.add(1)))
}
