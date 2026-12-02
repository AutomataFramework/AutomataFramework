// `@automataframework/3d`: drawing for 3D games. Draw calls are immediate, as in Raylib: call them from `draw` and
// what you called is on the screen that frame. Physics is its own package, so the camera asks the level through a
// `SceneQuery` the game hands it. Formats may change.
export { drawBox, drawLevel, drawModel, drawPlane, drawPlayer } from './features/draw/draw.ts'
export { camera3d } from './features/camera/camera.ts'
export type { CameraStats } from './features/camera/camera.ts'
export { controls3d } from './features/camera/controls.ts'
export { openStage3d, stage3d } from './features/stage/stage.ts'
export { run3d } from './features/run/run.ts'
export { readGlb } from './features/gltf/gltf.ts'
export { rendererName, screenSize } from './features/renderer/renderer.ts'
