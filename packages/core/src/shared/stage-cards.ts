import { rendererShared } from '../engine/keys.ts'
import type { ShaderModule } from '../pipelines/shader.ts'
import type { FilterEntry, ScreenFilter } from '../view/filters.ts'
import type { QuadOptions } from '../view/quad.ts'
import type { Rectangle } from '../view/fit-rectangle.ts'
import type { RenderType } from '../pipelines/render-type.ts'
import type { QualityLevel, Stage } from '../view/stage.ts'
import type { Vector3D } from '../numbers/vector-3d.ts'

/** Stores a stage image. A render target supplies its own pixels and leaves the byte array empty. */
export type StageImage2D = {
  width: number
  height: number
  bytes: Uint8Array<ArrayBuffer>
  target?: RenderType<'texture'>
  /** A ground shadow occupies a slot in the plane's draw order. */
  groundShadow?: true
}
/** Describes a card drawn on a two-dimensional stage. */
export type StageCard2D = {
  layer?: number
  image: StageImage2D
  picture: string
  normal?: StageImage2D | undefined
  position3D: Vector3D
  rotation: number
  size: readonly [number, number]
  options: QuadOptions
}
/** Collects stage cards and their view bounds for one frame. */
export type CardFrame2D = {
  front: number
  back: number
  area: Rectangle
  background: string
  cards: StageCard2D[]
  occluders?:
    | readonly {
        polygon: readonly { x: number; y: number }[]
        position3D: Vector3D
        rotation: number
        scale: number
        oneWay?: boolean
      }[]
    | undefined
  lights: { component: unknown; position3D: Vector3D }[]
  radial?: {
    strip: RenderType<'texture'>
    pixelsPerUnit: number
    pixelArt: boolean
    softSamples: number
    maximumPenumbra: number
    lamps: {
      id: string
      position3D: Vector3D
      range: number
      colour: string
      intensity: number
      direction3D?: Vector3D
      cone?: { inner: number; outer: number }
      plane: number
      row: number
      radius: number
      softness: number
      scene: boolean
    }[]
  }
  atmosphere?: string | undefined
  filters?: readonly FilterEntry[] | undefined
}

type StageCards2D = {
  stage?: Stage
  shaders?: readonly ShaderModule[]
  filters?: readonly ScreenFilter[]
  images?: WeakMap<RenderType<'texture'>, StageImage2D>
  read?(): CardFrame2D
  readLit?(look: { lighting: string; quality: QualityLevel; available: number }): CardFrame2D
  compose?(target: string): void
  finish?(): void
}

/** The stage supplies cards in world units. The look owns the scene and the final presentation. */
export const stageCards2D = rendererShared<StageCards2D>('stageCards2D', { create: () => ({}) })
