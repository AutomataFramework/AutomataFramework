import type { Game, State } from '../game/game.ts'
import type { Manifest } from '../content/manifest.ts'

type Point = readonly [number, number, number]
/** What a ray or a ball swept through the level hits first: how far along, and the level piece's id. */
export type Hit = { distance: number; id: string }
/**
 * What the 3D camera asks of the level (the seam between drawing and physics): the nearest piece a ray, or a ball of
 * `radius`, meets going from `from` to `to`, leaving out the pieces in `skip`. `null` when nothing is in the way.
 */
export type SceneQuery = {
  castRay(from: Point, to: Point, skip?: readonly string[]): Hit | null
  castShape(from: Point, to: Point, radius: number, skip?: readonly string[]): Hit | null
}

/** What on-screen controls call: holds an action (`true`), lets it go (`false`), or pushes a stick. */
export type Touch = (action: string, value: boolean | [number, number], player?: number) => void

/**
 * Where a game is drawn (Strategy): the 2D stage, the 3D stage, or another. The shell and each package's `run` play
 * a game through this alone, so they never need to know which one it is.
 */
export type Stage = {
  canvas: HTMLCanvasElement
  /** Shows the canvas as big as a box of this size lets it be. */
  fit(boxWidth: number, boxHeight: number): void
  /** One frame: runs the game's `draw` and shows the picture. */
  draw<G>(game: Game<G>, state: State<G>): void
  /** Where in the canvas, in the game's own pixels, a point on the page is. */
  pointAt(x: number, y: number): [number, number]
  /** Notes how long the game's update took this frame. */
  timeUpdate(ms: number): void
  /** What `__automata.stats()` adds: the frame rate, the renderer, and whatever else this stage reports. */
  stats(): Record<string, unknown>
  /** Hands the stage the same `touch` the on-screen controls use, so it can feed its own gestures in. */
  connect(touch: Touch): void
}

/** Opens a stage for a game's files; the shell and `run` take one of these. */
export type OpenStage = (options: {
  manifest: Manifest
  /** Pixel art grows by whole numbers and stays sharp. */
  pixelArt: boolean
  /** Where the canvas goes. The caller sizes the box with `fit`. */
  parent: HTMLElement
  canvas?: HTMLCanvasElement
  read(path: string): Promise<Blob>
  /** The game's loaded content files by id, for a stage that needs its own (a level, the controls). */
  files?: Record<string, unknown>
}) => Promise<Stage>
