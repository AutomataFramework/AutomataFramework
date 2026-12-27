import type { Entity } from 'koota'
import type { Renderer, RendererKey } from '../engine/types.ts'
import { rendererShared } from '../engine/keys.ts'
import type { Vector2D } from '../numbers/vector-2d.ts'
import type { Vector3D } from '../numbers/vector-3d.ts'
import type { WorldQuery3D } from '../numbers/world-query.ts'
import type { Place } from '../view/stage.ts'
import type { Rectangle } from '../view/fit-rectangle.ts'

/** Identifies an object's bounds and optional plane for picking. */
export type PlacedThing = {
  readonly thing: string
  readonly label: string
  readonly low: Place
  readonly high: Place
  readonly plane?: string
}
/** Describes a layer available to a picking operation. */
export type PickLayer = 'interface' | 'gizmo' | 'object' | 'ground'
/** Reports the result of picking a scene object. */
export type PickResult = {
  readonly layer: PickLayer
  readonly id: string
  readonly entity: Entity | undefined
  readonly position2D?: Vector2D
  readonly position3D?: Vector3D
}
type Options = { layers?: readonly PickLayer[]; pane?: string }
/** Provides operations for selecting drawn objects. */
export type Picking = {
  /** CSS pixels relative to the selected pane, or to the game canvas. */
  at(x: number, y: number, options?: Options): Promise<PickResult | undefined>
  hovered(): PickResult | undefined
}
/** Resolves object and ground picks in one view. */
export type PickView = {
  object(x: number, y: number): Promise<PickResult | undefined>
  ground?(x: number, y: number, query: WorldQuery3D): PickResult | undefined
}
type Pane = {
  area: Rectangle
  view?: PickView
  overlay?: Promise<void>
  gizmo?: (x: number, y: number) => string | undefined
}
function create() {
  let hover: PickResult | undefined
  let request = 0
  const panes = new Map<string, Pane>()
  const main: Pane = { area: { left: 0, top: 0, width: 0, height: 0 } }
  const state = {
    canvas: undefined as HTMLCanvasElement | undefined,
    query: undefined as WorldQuery3D | undefined,
    main,
    panes,
    reset() {
      request++
      hover = undefined
      panes.clear()
      delete main.view
      delete main.gizmo
      delete main.overlay
      state.query = undefined
    },
    hovered: () => hover,
    async at(x: number, y: number, options: Options = {}) {
      const pending = ++request
      const result = await hit(x, y, options)
      if (pending === request) hover = result
      return result
    },
  }
  async function hit(x: number, y: number, { pane, layers }: Options) {
    const canvas = state.canvas
    const selected = pane === undefined ? main : panes.get(pane)
    if (!canvas || !selected) return
    const box = canvas.getBoundingClientRect()
    const { left, top, width, height } = pane === undefined ? box : selected.area
    if (!(x >= 0 && y >= 0 && x < width && y < height)) return
    const wants = (layer: PickLayer) => !layers || layers.includes(layer)
    if (wants('interface')) {
      const element = canvas.ownerDocument.elementFromPoint(
        x + left + (selected === main ? 0 : box.left),
        y + top + (selected === main ? 0 : box.top),
      )
      if (element && element !== canvas && !element.contains(canvas))
        return {
          layer: 'interface' as const,
          id: element.id || element.getAttribute('aria-label') || element.localName,
          entity: undefined,
        }
    }
    if (wants('gizmo')) {
      if (selected.overlay) await selected.overlay
      const id = selected.gizmo?.(x, y)
      if (id) return { layer: 'gizmo' as const, id, entity: undefined }
    }
    const view = selected.view
    if (!view) return
    const across = x / width,
      down = y / height
    const object = wants('object') && (await view.object(across, down))
    if (object) return object
    if (wants('ground') && state.query) return view.ground?.(across, down, state.query)
  }
  return state
}
/** The renderer key for finding what lies under a point on the canvas. */
export const picking: RendererKey<Picking> = /* @__PURE__ */ rendererShared('picking', {
  create,
  shutdown: (value) => value.reset(),
  stop: (value) => value.reset(),
})
/**
 * Gets the renderer's picking views.
 * @param renderer - Renderer for the current view.
 */
export function pickViews(renderer: Renderer) {
  return renderer.shared(picking) as ReturnType<typeof create>
}
