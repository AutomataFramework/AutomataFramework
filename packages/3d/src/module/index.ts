export { editorModule3D, editorCamera3D } from './editor.ts'
export type RenderLook3D = {
  readonly look: Readonly<import('../look/appearance-settings.ts').LookSettings3D>
  readonly lowered: readonly import('../look-definition/definition.ts').LoweredPass3D[]
  readonly globalUniforms: readonly string[]
}
export type { Stage3D } from '../stage/stage.ts'
export {
  drawnCameraFades3D,
  module3D,
  render3D,
  setGlobalUniform3D,
  type Render3D,
  type ModuleOptions3D,
} from './module.ts'
export {
  plainLook3D,
  type LoweredPass3D,
  type LookDefinition3D,
  type MaterialBinding3D,
} from '../look-definition/definition.ts'
export type { FrameDraws3D, FigureDraw3D, CameraView3D } from '../figure-draw/frame.ts'
export { placeOf3D, scene3D } from './scene.ts'
export { changeObject3D } from './subjects.ts'
export { inspection3D } from './inspect.ts'

export type {
  RenderNode3D,
  NodeContext3D,
  FrameView3D,
  NodeTrace3D,
  ScenePass3D,
  RenderGraph3D,
} from '../render-graph/types.ts'
