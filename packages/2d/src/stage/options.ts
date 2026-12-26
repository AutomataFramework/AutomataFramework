import type { ScreenFilter, FilterEntry, ShaderModule, Shading } from '@automataframework/core'

export type ModuleOptions2D = {
  shading?: Shading
  shaders?: readonly ShaderModule[]
  filters?: readonly ScreenFilter[]
  filterList?: readonly FilterEntry[]
  pixelArt?: boolean
  pixelsPerUnit?: number
  canvas?: HTMLCanvasElement
  /** The id of a `scene2D` file. `findSubject` and `changeObject2D` then know its things by name. */
  scene?: string
}
