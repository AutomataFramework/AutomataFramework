export { applyStencil } from './render/state/stencil.ts'
export { targetSet } from './render/pictures/targets.ts'
export { filterAccess } from './feedback-requests/presentation.ts'
export { filterSteps, filterStep, filterRunner } from './render/filters/runner.ts'
export { bayerThreshold } from './render/shaders/bayer.ts'
export { paletteTable } from './render/filters/palette-table.ts'
export { paletteSnapFilter } from './render/filters/palette.ts'
export { colourMatrixFilter, gradeFilter, crtFilter, lcdFilter } from './render/filters/filters.ts'
export * from './view/filters.ts'
// `@automataframework/core/render`: the one `three` renderer of a canvas. The main entry never imports this file,
// because no file of `three` may load in Node (rule S22).
export { openRenderOwner, stopRenderOwner } from './render/owner/owner.ts'
export { pipelineEntry } from './render/programs/manager.ts'
export { programGeometry } from './render/programs/geometry.ts'
export { screenPass } from './render/owner/screen.ts'
export { setInputs, shaderInput } from './render/programs/program.ts'
export type { InputValue } from './render/programs/program.ts'
export { packOwner, setOwner, unpackOwner, unpackOwnerNode } from './render/shaders/owner.ts'
export {
  depthReader,
  radialBlocker,
  radialShadow,
  radialVisibility,
  sampledRadialShadow,
  unpackDepth,
} from './render/shaders/depth.ts'
export { tone } from './render/shaders/colour.ts'
export { sharpen } from './render/shaders/sharpen.ts'
export { grade } from './render/shaders/grade.ts'
export { targetWriter } from './render/shaders/target-writer.ts'
export type * from './render/contract/types.ts'

export type { GradeControl, GradeSettings } from './colour/grade.ts'
export { geometryFor as quadGeometry, quads, quadPipelines, type Quad, type QuadPicture } from './render/quads/quads.ts'
export { quadOwners, quadCard, quadState, quadMaterial } from './render/shaders/quad-card.ts'
