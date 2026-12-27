import { pickViews } from '../picking/picking.ts'
import { gizmos, type Gizmos } from './gizmos.ts'
import type { Renderer } from '../engine/types.ts'
import { paintMarks } from './paint.ts'
import type { Rectangle } from '../view/fit-rectangle.ts'
import type { OverlayScene, ViewPane, PaneRenderer, OverlayTargets, PaneFrame } from './types.ts'
export type * from './types.ts'
type State = {
  layer?: HTMLCanvasElement
  image?: (pane: string) => HTMLCanvasElement | undefined
  scene?: OverlayScene | null
  panes?: readonly ViewPane[] | null
}
const session = Symbol('editor session')
export function editorState(renderer: Renderer & { [session]?: State }): State {
  return (renderer[session] ??= {})
}
/**
 * Sets the scene shown in the editor overlay.
 * @param renderer - Renderer for the current view.
 * @param scene - Overlay marks to display.
 */
export function editorOverlay(renderer: Renderer, scene: OverlayScene | null) {
  editorState(renderer).scene = scene
}
/**
 * Configures the editor's view panes.
 * @param renderer - Renderer for the current view.
 * @param panes - Pane layout to display.
 */
export function editorPanes(renderer: Renderer, panes: readonly ViewPane[] | null) {
  if (panes) {
    if (panes.length > 3 || new Set(panes.map((pane) => pane.id)).size !== panes.length)
      throw RangeError('Give up to 3 panes with different ids.')
    for (const { area, resolution, framesPerSecond, view } of panes) {
      if (view.type === 'layers' && (!Number.isFinite(view.spread) || view.spread < 0 || !(view.view.zoom > 0)))
        throw RangeError('Give the layers pane a nonnegative spread and positive zoom.')
      if (!(resolution >= 0.25 && resolution <= 1 && framesPerSecond > 0 && area.width > 0 && area.height > 0))
        throw RangeError('Give each pane a positive size and frame rate and a resolution from 0.25 to 1.')
    }
  }
  editorState(renderer).panes = panes
}

/**
 * Connects a canvas to an editor pane renderer.
 * @param renderer - Renderer for the current view.
 * @param canvas - Canvas receiving editor draws.
 * @param open - Creates the pane renderer.
 */
export function editorLayer(renderer: Renderer, canvas: HTMLCanvasElement, open: () => PaneRenderer) {
  const picks = pickViews(renderer)
  const pending: Gizmos = []
  Object.defineProperty(renderer, gizmos, { configurable: true, value: pending })
  function clear() {
    picks.panes.clear()
    delete picks.main.gizmo
    delete picks.main.overlay
    pending.length = 0
  }
  const layer = canvas.ownerDocument.createElement('canvas')
  layer.dataset.film = 'out'
  const context = layer.getContext('2d')!
  const views = new Map<
    string,
    { surface: PaneRenderer; image: HTMLCanvasElement; key: string; time: number; frame?: PaneFrame }
  >()
  Object.assign(editorState(renderer), { layer, image: (id: string) => views.get(id)?.image })
  let serial = 0
  function reset() {
    clear()
    ++serial
    layer.remove()
    for (const { surface } of views.values()) surface.destroy()
    views.clear()
  }
  function draw(main: PaneFrame) {
    const { scene: overlay, panes } = editorState(renderer)
    const scene = pending.length ? { marks: [...(overlay?.marks ?? []), ...pending] } : overlay
    clear()
    if (!scene?.marks.length && !panes?.length) {
      reset()
      return
    }
    const revision = ++serial
    const density = globalThis.devicePixelRatio || 1
    const width = canvas.clientWidth || canvas.width,
      height = canvas.clientHeight || canvas.height
    layer.width = Math.round(width * density)
    layer.height = Math.round(height * density)
    Object.assign(layer.style, {
      position: 'absolute',
      pointerEvents: 'none',
      left: canvas.offsetLeft + 'px',
      top: canvas.offsetTop + 'px',
      width: width + 'px',
      height: height + 'px',
    })
    if (!layer.parentNode) canvas.after(layer)
    context.scale(density, density)
    for (const [id, view] of views)
      if (!panes?.some((pane) => pane.id === id)) {
        view.surface.destroy()
        views.delete(id)
      }
    function marks(frame: PaneFrame, area: Rectangle, show?: readonly string[], id?: string) {
      const selected =
        id === undefined ? picks.main : ({ area, ...(frame.pick && { view: frame.pick }) } as typeof picks.main)
      if (id !== undefined) picks.panes.set(id, selected)
      const wanted: OverlayScene['marks'][number][] = []
      for (const mark of scene?.marks ?? []) {
        if (show && !show.includes(mark.layer)) continue
        if (mark.type === 'outline' && frame.outline) {
          for (const edge of frame.outline(mark.thing, area)) wanted.push({ ...mark, ...edge })
        } else wanted.push(mark)
      }
      if (!wanted.length) return
      function paint(targets?: OverlayTargets) {
        if (serial !== revision) return
        if (wanted.some((mark) => mark.id))
          selected.gizmo = (x, y) => {
            const probe = canvas.ownerDocument.createElement('canvas')
            probe.width = probe.height = 1
            const pixel = probe.getContext('2d', { willReadFrequently: true })!
            pixel.translate(-x, -y)
            for (const mark of wanted.toReversed()) {
              if (!mark.id) continue
              paintMarks(pixel, area, frame.project, [mark], targets)
              if (pixel.getImageData(0, 0, 1, 1).data[3]) return mark.id
            }
          }
        context.save()
        context.translate(area.left, area.top)
        context.beginPath()
        context.rect(0, 0, area.width, area.height)
        context.clip()
        paintMarks(context, area, frame.project, wanted, targets)
        context.restore()
      }
      if (frame.read && wanted.some((mark) => mark.type === 'outline' || mark.behind !== 'onTop'))
        selected.overlay = frame.read().then(paint)
      else paint()
    }
    if (!panes?.length) marks(main, { left: 0, top: 0, width, height })
    for (const pane of panes ?? []) {
      const { area, id } = pane
      let held = views.get(id)
      const key = JSON.stringify([pane.view, pane.resolution, area.width, area.height, density])
      if (!held || held.key !== key) {
        held?.surface.destroy()
        held = { surface: open(), image: canvas.ownerDocument.createElement('canvas'), time: -Infinity, key }
        views.set(id, held)
      }
      const now = renderer.milliseconds
      if (!held.frame || now < held.time || now - held.time >= 1000 / pane.framesPerSecond) {
        const image = held.image
        image.width = Math.max(1, Math.round(area.width * density * pane.resolution))
        image.height = Math.max(1, Math.round(area.height * density * pane.resolution))
        held.frame = held.surface.draw(pane, image.width, image.height)
        image.getContext('2d')!.drawImage(canvas, 0, 0, image.width, image.height)
        held.time = now
      }
      context.drawImage(held.image, area.left, area.top, area.width, area.height)
      marks(held.frame, area, pane.show, id)
    }
  }
  return { draw, reset }
}
