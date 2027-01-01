import { AlwaysDepth, GreaterDepth, LessEqualDepth, type Material } from 'three/webgpu'
import type { DrawState } from '../contract/types.ts'

type Depth = NonNullable<DrawState['depth']>
export function depthKey(test: Depth['test']) {
  return typeof test === 'string' ? 'depth ' + test : test && 'depth test'
}
export function applyDepth(material: Material, { test, write }: Depth) {
  material.depthTest = !!test
  material.depthFunc = test === 'always' ? AlwaysDepth : test === 'farther' ? GreaterDepth : LessEqualDepth
  material.depthWrite = write
}
