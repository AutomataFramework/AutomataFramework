import type { ShaderContext } from '@automataframework/core/render'
import type { TextureNode } from 'three/webgpu'
import { int, vertexIndex, vertexStage } from 'three/tsl'
import { recordAt, type Triple } from './records.ts'

export const paintedInput = { name: 'painted', type: 'texture', feature: 'PAINTED_LIGHT' } as const
export function paintStream(input: ShaderContext['input']) {
  const read = recordAt(input(paintedInput.name) as TextureNode)
  return vertexStage(read(int(vertexIndex)).rgb.div(128))
}
export function modulate(context: ShaderContext, light: Triple) {
  return context.choice.features.includes(paintedInput.feature) ? light.mul(paintStream(context.input)) : light
}
