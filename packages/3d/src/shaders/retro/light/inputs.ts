import { cloudLight } from '../../shared/cloud.ts'
import type { radialLighting } from '../../shared/radial.ts'
import { vintageLightLength } from './layout.ts'
import { vintageLightSlots } from './slots.ts'
import type { TextureNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput } from '@automataframework/core/render'
import { rows, recordAt, type Scalar, type Triple } from '../../shared/records.ts'
export {
  rows,
  recordAt,
  type Row,
  type Rows,
  type Pair,
  type Triple,
  type Scalar,
  type Records,
} from '../../shared/records.ts'

export const drawInputs: readonly ShaderInput[] = [
  { name: 'draw', type: 'vec4', length: 24 },
  { name: 'lights', type: 'vec4', length: vintageLightLength },
  { name: 'environment', type: 'texture' },
] as const
export const litInputs: readonly ShaderInput[] = [...drawInputs, { name: 'shadow', type: 'depth' }] as const
export function lightingInputs(context: ShaderContext | ShaderContext['input']) {
  const input = typeof context === 'function' ? context : context.input
  return {
    input,
    cloud: typeof context === 'function' ? (_point: Triple, light: Scalar) => light : cloudLight(context),
    draw: rows(input, 'draw'),
    lights: vintageLightSlots(rows(input, 'lights')),
    record: recordAt(input('environment') as TextureNode),
    shadow: input('shadow') as TextureNode,
  }
}
type Radial = ReturnType<typeof radialLighting>
export type Lighting = ReturnType<typeof lightingInputs> & { lamps?: Triple; radial?: Radial }
