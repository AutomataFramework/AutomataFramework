import {
  AlwaysStencilFunc,
  NeverStencilFunc,
  EqualStencilFunc,
  NotEqualStencilFunc,
  LessStencilFunc,
  LessEqualStencilFunc,
  GreaterStencilFunc,
  GreaterEqualStencilFunc,
  KeepStencilOp,
  ZeroStencilOp,
  ReplaceStencilOp,
  InvertStencilOp,
  IncrementStencilOp,
  DecrementStencilOp,
  type Material,
} from 'three/webgpu'
import type { DrawState } from '../contract/types.ts'

const comparisons = {
  always: AlwaysStencilFunc,
  never: NeverStencilFunc,
  equal: EqualStencilFunc,
  notEqual: NotEqualStencilFunc,
  less: LessStencilFunc,
  lessEqual: LessEqualStencilFunc,
  greater: GreaterStencilFunc,
  greaterEqual: GreaterEqualStencilFunc,
}
const changes = {
  keep: KeepStencilOp,
  zero: ZeroStencilOp,
  replace: ReplaceStencilOp,
  invert: InvertStencilOp,
  increment: IncrementStencilOp,
  decrement: DecrementStencilOp,
}
export function stencilState({
  compare = 'always',
  pass = 'keep',
  fail = 'keep',
  depthFail = 'keep',
  readMask = 255,
  writeMask = 255,
}: NonNullable<DrawState['stencil']>) {
  return { compare, pass, fail, depthFail, readMask, writeMask }
}
/**
 * Configures stencil tests and writes on a material.
 * @param material - Material to configure.
 * @param state - Stencil comparison and operations.
 * @param reference - Reference value for the test.
 */
export function applyStencil(material: Material, state: NonNullable<DrawState['stencil']>, reference = 0) {
  const { compare, pass, fail, depthFail, readMask, writeMask } = stencilState(state)
  material.stencilWrite = true
  material.stencilRef = reference
  material.stencilFunc = comparisons[compare]
  material.stencilFuncMask = readMask
  material.stencilWriteMask = writeMask
  material.stencilFail = changes[fail]
  material.stencilZFail = changes[depthFail]
  material.stencilZPass = changes[pass]
}
