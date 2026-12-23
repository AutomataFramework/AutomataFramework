import type { Playable, State } from '../runtime/game.ts'
import type { Manifest } from '../kinds/manifest.ts'
import type { Vector3D } from '../numbers/vector-3d.ts'
import type { Vector2D } from '../numbers/vector-2d.ts'
import type { Rectangle, Shown, View } from './fit-rectangle.ts'
import type { FrameStats } from './stats.ts'

export type Place = Vector2D | Vector3D
export type Position = { position2D: Vector2D; position3D?: never } | { position3D: Vector3D; position2D?: never }

/** A renderer bound to the context provided when it opened. Page coordinates include the parent offset. */
export type Stage = {
  canvas: HTMLCanvasElement
  fit(width: number, height: number, keep?: Rectangle): void
  view(): Shown & { uncovered: View }
  uncovered(box?: Rectangle): void
  seen(): Rectangle
  resolution(): number
  suppressShake?(): boolean
  /** Display-only values for HUD paths starting with stage. */
  hud?(): Record<string, string | number>
  look?(name: string): void
  quality?(level: 1 | 2 | 3): void
  limitPixelRatio(cap: number): void
  background(): string
  draw<GameState>(game: Playable<GameState>, state: State<GameState>): void
  pointAt(x: number, y: number): [number, number]
  timeUpdate(ms: number): void
  stats(): FrameStats
  rendererName(): string
  connect?(touch: (action: string, value: boolean | [number, number]) => void): void
  toPage: (place: Place) => Vector2D & { visible: boolean; pixelsPerUnit?: number }
}

export type OpenStage = (options: {
  manifest: Manifest
  pixelArt: boolean
  parent: HTMLElement
  canvas?: HTMLCanvasElement
  read(path: string): Promise<Blob>
}) => Promise<Stage>

/** Flat stages have no camera. A world point stays hidden at the game's origin. */
export function pagePoint2D(place: Place, shown: Shown, parent: Pick<Rectangle, 'left' | 'top'>) {
  const visible = !('z' in place)
  const { x, y } = visible ? place : { x: 0, y: 0 }
  const { canvas, view, scale } = shown
  return {
    x: parent.left + canvas.left + (x - view.left) * scale,
    y: parent.top + canvas.top + (y - view.top) * scale,
    visible,
  }
}
