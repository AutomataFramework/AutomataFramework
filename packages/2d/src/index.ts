// `@automataframework/2d`: drawing for 2D games. Draw calls are immediate, as in Raylib: call them from `draw` and
// what you called is on the screen that frame. A game starts with `startGame` from the shell; the bare loop (`run` in
// `features/run/`) is the framework's own, for its tests. Formats may change.
export { clear2D, screenSize, uncoveredView2D, view2D } from './renderer/renderer.ts'
export { openStage2D } from './stage/stage.ts'
export { drawSprite2D } from './draw/sprites.ts'
export { drawCircle2D, drawLine2D, drawRect2D } from './draw/shapes.ts'
export { drawText2D } from './draw/text.ts'
export { drawEntities2D, drawSet2D, label2D, shape2D, sprite2D } from './draw/draw.ts'
export { frameStats } from './renderer/frame-count.ts'
export { rendererName2D } from './renderer/renderer.ts'
export { type FrameStats, createStats, fitScale, insideView, viewOf } from '@automataframework/core'
