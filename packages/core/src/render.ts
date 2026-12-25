// `@automataframework/core/render`: the one `three` renderer of a canvas. The main entry never imports this file,
// because no file of `three` may load in Node (rule S22).
export { openRenderOwner, stopRenderOwner } from './render/owner/owner.ts'
export { pipelineEntry } from './render/programs/manager.ts'
export { programGeometry } from './render/programs/geometry.ts'
export { screenPass } from './render/owner/screen.ts'
export { setInputs, shaderInput } from './render/programs/program.ts'
export type { InputValue } from './render/programs/program.ts'
export { setOwner, unpackOwner, unpackOwnerNode } from './render/shaders/owner.ts'
export { depthReader, unpackDepth } from './render/shaders/depth.ts'
export { tone } from './render/shaders/colour.ts'
export { sharpen } from './render/shaders/sharpen.ts'
export { grade } from './render/shaders/grade.ts'
export { targetWriter } from './render/shaders/target-writer.ts'
export type * from './render/contract/types.ts'

export type { GradeControl, GradeSettings } from './colour/grade.ts'
