export type { Group2D, BackBuffer2D, Occluder2D } from './composition/types.ts'
export { drawGroup2D, copyBackBuffer2D } from './draw/group.ts'
export { editorCamera2D, editorModule2D } from './editor/editor.ts'
export {
  clear2D,
  drawOnPlane2D,
  rendererName2D,
  screenSize,
  stage2D,
  type Stage2D,
  uncoveredView2D,
  view2D,
} from './renderer/renderer.ts'
export type { Drawn2D } from './renderer/position.ts'
export { module2D } from './stage/stage.ts'
export type { ModuleOptions2D } from './stage/options.ts'
export {
  placeOf2D,
  scene2D,
  sceneKind2D,
  type Object2D,
  type Plane2D,
  type Scene2D,
  type SceneChange2D,
} from './scene/scene.ts'
export { changeObject2D, type SceneFinder2D } from './scene/subjects.ts'
export { drawSprite2D, type SpriteOptions2D } from './draw/sprites.ts'
export { drawCircle2D, drawLine2D, drawRect2D } from './draw/shapes.ts'
export { drawText2D } from './draw/text.ts'
export { drawEntities2D, drawSet2D, plane2D, label2D, shape2D, sprite2D, spriteStyle2D } from './draw/draw.ts'
export { frameStats } from './renderer/frame-count.ts'
export { clip2D, type Clip2D, playClip2D, clipPicture2D } from '@automataframework/core'
export { type FrameStats, createStats, fitScale, insideView, viewOf } from '@automataframework/core'
export { type Camera2D, type Cameras2D, cameras2D } from './scene/cameras.ts'
export { path2D, pathLength2D, pathPoint2D, type PathFile2D } from './scene/path.ts'
export { paintTerrain2D } from './scene/terrain.ts'
export type { Terrain2D } from './scene/terrain-rules.ts'
export { type Tilemap2D, tilemap2D } from './scene/tilemap.ts'
export type { CameraRequest2D, CameraDirector2D } from './camera/rig.ts'
export { cameraFacing2D, cameraRig2D, useCamera2D, releaseCamera2D } from './camera/rig.ts'
export { drawTilemap2D } from './draw/tiles.ts'
export {
  animation2D,
  type AnimationFile2D,
  playAnimation2D,
  setAnimation2D,
  clipMarker2D,
} from '@automataframework/core'
export {
  type Effector2D,
  type EffectorShape2D,
  setEffector2D,
  addEffectorEffect2D,
  type Interact2D,
} from '@automataframework/core'
export * from './editor/gizmos.ts'
