import type { PipelineEntry } from '../pipelines/types.ts'
import type { Vector3D } from '../numbers/vector-3d.ts'
import type { Vector2D } from '../numbers/vector-2d.ts'
import type { Rectangle, Shown } from './fit-rectangle.ts'
import type { FrameStats } from './stats.ts'

/** Defines the lens used to project a scene. */
export type Projection = { type: 'perspective'; fieldOfView: number } | { type: 'orthographic'; height: number }
/** Describes frame dimensions and timing within a simulation tick. */
export type FrameView = {
  readonly tick: number
  readonly tickProgress: number
  readonly milliseconds: number
  readonly width: number
  readonly height: number
  /** Scene dimensions before enlargement. */
  readonly nativeWidth?: number
  readonly nativeHeight?: number
  /** On a reset, filters read the current image in place of previous history. */
  readonly historyReset?: boolean
}

/** Represents a position in two or three dimensions. */
export type Place = Vector2D | Vector3D
export type Position = { position2D: Vector2D; position3D?: never } | { position3D: Vector3D; position2D?: never }

/** Manages the game canvas, visible area and rendering resolution. */
export type Stage = {
  readonly canvas: HTMLCanvasElement
  fit(width: number, height: number, keep?: Rectangle): void
  view(): Shown
  /** Tells the stage which part no panel covers. No argument means the whole view. */
  setUncoveredArea(box?: Rectangle): void
  visibleArea(): Rectangle
  resolution(): number
  limitPixelRatio(cap: number): void
  background(): string
  pointAt(x: number, y: number): readonly [number, number]
  toPage(place: Place): PagePoint
  stats(): FrameStats
  rendererName(): string
  /** The pipelines built on this stage, in order of first use. */
  pipelines?(): readonly PipelineEntry[]
  /** Gives a stage the shell's touch input, for dragging to look around. */
  connect?(touch: TouchSender): void
  /** True while the stage itself shakes the picture, so the shell must not shake it too. */
  shakesItself?(): boolean
  /** Display-only values for HUD paths that start with `stage`. */
  hudValues?(): Readonly<Record<string, string | number>>
  /** Present only where the stage supports it. The shell hides the matching setting when absent. */
  readonly looks?: LookPort
  readonly capture?: CapturePort
}
/** The point on the page, including the offset of the game's parent element. */
export type PagePoint = Vector2D & { visible: boolean; pixelsPerUnit?: number }
/** Sends touch control input to the game. */
export type TouchSender = (action: string, value: boolean | readonly [number, number]) => void
/** Names a rendering quality preset. */
export type QualityLevel = 'low' | 'medium' | 'high' | 'ultra'
/** Exposes available looks and supported quality levels. */
export type LookPort = {
  names(): readonly string[]
  current(): string
  choose(name: string): void
  /** The levels that this device can run, from low to high. */
  qualities(): readonly QualityLevel[]
  setQuality(level: QualityLevel): void
  /** What this device turned down from the chosen settings, and why. Absent on a stage that turns nothing down. */
  lowered?(): readonly { readonly setting: string; readonly reason: string }[]
}
/** Provides operations for capturing rendered output. */
export type CapturePort = { picture(): Promise<Blob>; frame(): Promise<Uint8Array> }

/**
 * A flat view takes stage pixels. A 3D point stays hidden at the game's origin.
 * @param place - Game position to project.
 * @param shown - Current view placement.
 * @param parent - Parent element's page offset.
 */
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
