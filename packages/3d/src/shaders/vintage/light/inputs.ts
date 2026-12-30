import { cloudLight } from '../../shared/cloud.ts'
import type { radialLighting } from '../../shared/radial.ts'
import { vintageLightLength } from './layout.ts'
import { vintageLightSlots } from './slots.ts'
import type { TextureNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput } from '@automataframework/core/render'
import { rows, recordAt } from '../../shared/records.ts'
export { rows, recordAt }
export type { Row, Rows, Pair, Triple, Scalar, Records } from '../../shared/records.ts'

export const drawInputs: readonly ShaderInput[] = [
  { name: 'draw', type: 'vec4', length: 24 },
  { name: 'lights', type: 'vec4', length: vintageLightLength },
  { name: 'environment', type: 'texture' },
] as const
export const litInputs: readonly ShaderInput[] = [...drawInputs, { name: 'shadow', type: 'depth' }] as const
export function lightingInputs(context: ShaderContext) {
  const { input } = context
  return {
    cloud: cloudLight(context),
    draw: rows(input, 'draw'),
    lights: vintageLightSlots(rows(input, 'lights')),
    record: recordAt(input('environment') as TextureNode),
    shadow: input('shadow') as TextureNode,
  }
}
export type Lighting = ReturnType<typeof lightingInputs> & { radial?: ReturnType<typeof radialLighting> }
