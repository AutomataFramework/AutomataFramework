// `@automataframework/2d`: drawing for 2D games. Draw calls are immediate, as in Raylib: call them from `draw` and
// what you called is on the screen that frame. A game starts with `startGame` from the shell; the bare loop (`run` in
// `features/run/`) is the framework's own, for its tests. Formats may change.
export { clear2D, screenSize, uncoveredView2D, view2D } from './features/renderer/renderer.ts'
export { openStage2D } from './features/stage/stage.ts'
export { drawSprite2D } from './features/sprites/sprites.ts'
export { drawCircle2D, drawLine2D, drawRect2D } from './features/shapes/shapes.ts'
export { drawText2D } from './features/text/text.ts'
export { drawEntities2D, drawSet2D, label2D, shape2D, sprite2D } from './features/draw/draw.ts'
export { frameStats } from './features/frame-count/frame-count.ts'
export { rendererName2D } from './features/renderer/renderer.ts'
export { type FrameStats, createStats, fitScale, insideView, viewOf } from '@automataframework/core'
