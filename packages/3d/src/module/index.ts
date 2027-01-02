export { editorModule3D, editorCamera3D } from './editor.ts'
/** Combines the resolved look with quality reductions. */
export type RenderLook = {
  readonly look: Readonly<import('../look/appearance-settings.ts').LookSettings>
  readonly lowered: readonly import('../look-definition/definition.ts').LoweredPass[]
  readonly globalUniforms: readonly string[]
}
export type { Stage3D } from '../stage/stage.ts'
export { drawnCameraFades, module3D, render, setGlobalUniform, type Render, type ModuleOptions3D } from './module.ts'
export { extendLook, plainLook } from '../look-definition/definition.ts'
export type { LookDefinition, LookExtension, LoweredPass, MaterialBinding } from '../look-definition/definition.ts'
export type { FrameDraws, FigureDraw, CameraView } from '../figure-draw/frame.ts'
export { placeOf3D, scene3D } from './scene.ts'
export { changeObject3D } from './subjects.ts'
export { inspection } from './inspect.ts'

export type { RenderNode, NodeContext, FrameView3D, NodeTrace, ScenePass, RenderGraph } from '../render-graph/types.ts'
