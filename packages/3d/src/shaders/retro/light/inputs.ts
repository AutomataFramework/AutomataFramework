import { cloudLight } from '../../shared/cloud.ts'
import type { radialLighting } from '../../shared/radial.ts'
import { retroLightLength } from './layout.ts'
import { retroLightSlots } from './slots.ts'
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
  { name: 'lights', type: 'vec4', length: retroLightLength },
  { name: 'environment', type: 'texture' },
] as const
export const litInputs: readonly ShaderInput[] = [...drawInputs, { name: 'shadow', type: 'depth' }] as const
export function lightingInputs(context: ShaderContext | ShaderContext['input']) {
  const input = typeof context === 'function' ? context : context.input
  return {
    input,
    cloud: typeof context === 'function' ? (_point: Triple, light: Scalar) => light : cloudLight(context),
    draw: rows(input, 'draw'),
    lights: retroLightSlots(rows(input, 'lights')),
    record: recordAt(input('environment') as TextureNode),
    shadow: input('shadow') as TextureNode,
  }
}
type Radial = ReturnType<typeof radialLighting>
export type Lighting = ReturnType<typeof lightingInputs> & { lamps?: Triple; radial?: Radial }
