// `@automataframework/2d`: drawing for 2D games. Draw calls are immediate, as in Raylib: call them from `draw` and
// what you called is on the screen that frame. A game starts with `startGame` from the shell; the bare loop (`run` in
// `features/run/`) is the framework's own, for its tests. Formats may change.
export { clear, screenSize } from './features/renderer/renderer.ts'
export { openStage } from './features/stage/stage.ts'
export { drawSprite } from './features/sprites/sprites.ts'
export { drawCircle, drawLine, drawRect } from './features/shapes/shapes.ts'
export { drawText } from './features/text/text.ts'
export { drawEntities, drawSet, label, shape, sprite } from './features/draw/draw.ts'
export { frameStats } from './features/frame-count/frame-count.ts'
export { rendererName } from './features/renderer/renderer.ts'
export type { FrameStats } from './features/frame-count/frame-count.ts'
