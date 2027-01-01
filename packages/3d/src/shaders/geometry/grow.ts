import { normalize, vec4 } from 'three/tsl'
import type { ShaderContext } from '@automataframework/core/render'
import type { Row, Scalar, Triple } from '../shared/records.ts'

export const growth = { name: 'grow', type: 'f32', feature: 'GROW' } as const

export function growVertex({ choice, input }: ShaderContext, world: Row, normal: () => Triple) {
  if (!choice.features.includes(growth.feature) || choice.features.includes('DEPTH_ONLY')) return world
  return world.add(vec4(normalize(normal()).mul(input(growth.name) as Scalar), 0))
}
