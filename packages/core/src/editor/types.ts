import type { Vector2D } from '../numbers/vector-2d.ts'
import type { Vector3D } from '../numbers/vector-3d.ts'
import type { Quaternion } from '../numbers/quaternion-3d.ts'
import type { Place, Projection } from '../view/stage.ts'
import type { Rectangle } from '../view/fit-rectangle.ts'

/** Describes the editor camera's position and zoom. */
export type EditorView2D = { position2D: Vector2D; zoom: number }
/** Describes an annotation drawn over a scene. */
export type OverlayMark =
  | { type: 'line'; from: Place; to: Place; width: number }
  | { type: 'box'; low: Place; high: Place; turn?: Quaternion }
  | { type: 'ring'; centre: Place; radius: number; facing?: Vector3D }
  | { type: 'cone'; tip: Place; direction: Place; angle: number; length: number }
  | { type: 'outline'; thing: string }
  | { type: 'label'; at: Place; text: string }
/** Groups annotations for the editor overlay. */
export type OverlayScene = {
  readonly marks: readonly (OverlayMark & {
    readonly id?: string
    readonly layer: string
    readonly colour: string
    readonly behind: 'faint' | 'hidden' | 'onTop'
  })[]
}
type PaneCamera = {
  readonly position3D: Vector3D
  readonly target3D: Vector3D
  readonly up3D?: Vector3D
  readonly near: number
  readonly far: number
  readonly projection: Projection
}
/** Defines an individual viewport in an editor layout. */
export type ViewPane = {
  readonly id: string
  readonly area: Rectangle
  readonly view:
    | { type: 'game' }
    | { type: 'free'; camera: PaneCamera }
    | { type: 'plan'; camera: PaneCamera; cutAt?: number }
    | { type: 'flat'; view: EditorView2D }
    | { type: 'layers'; view: EditorView2D; spread: number }
  readonly resolution: number
  readonly framesPerSecond: number
  readonly show: readonly string[]
}

export type OverlayTargets = {
  width: number
  height: number
  owner: Uint16Array
  depth: Float32Array
  find(thing: string): number
}
export type PaneFrame = {
  pick?: import('../picking/picking.ts').PickView
  project: Project
  outline?(thing: string, area: Rectangle): readonly OverlayMark[]
  read?(): Promise<OverlayTargets>
}
/** Draws a view within an editor pane. */
export type PaneRenderer = { draw(pane: ViewPane, width: number, height: number): PaneFrame; destroy(): void }

export type Project = (point: Place) => { x: number; y: number; depth?: number }
