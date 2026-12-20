import type { Game, State } from '../game/game.ts'
import type { Manifest } from '../manifest/manifest.ts'
import type { Vector2D } from '../maths/vector-2d.ts'
import type { Rectangle, Shown, View } from './fit.ts'
import type { FrameStats } from './stats.ts'

/** A renderer bound to the context provided when it opened. Page coordinates include the parent offset. */
export type Stage = {
  canvas: HTMLCanvasElement
  fit(width: number, height: number, keep?: Rectangle): void
  view(): Shown & { uncovered: View }
  uncovered(box?: Rectangle): void
  seen(): Rectangle
  resolution(): number
  limitPixelRatio(cap: number): void
  background(): string
  draw<GameState>(game: Game<GameState>, state: State<GameState>): void
  pointAt(x: number, y: number): [number, number]
  timeUpdate(ms: number): void
  stats(): FrameStats
  rendererName(): string
  connect?(touch: (action: string, value: boolean | [number, number]) => void): void
  toPage: (place: Vector2D) => Vector2D & { visible: boolean }
}

export type OpenStage = (options: {
  manifest: Manifest
  pixelArt: boolean
  parent: HTMLElement
  canvas?: HTMLCanvasElement
  read(path: string): Promise<Blob>
}) => Promise<Stage>
