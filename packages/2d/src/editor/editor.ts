import {
  editorLayer,
  rendererShared,
  type Module,
  type Renderer,
  type EditorView2D,
  type Rectangle,
  type Place,
} from '@automataframework/core'
import { handles, type Move } from './handles.ts'
import { flatView, gameView, type PictureView } from '../camera/projection.ts'
import { started, stage2D } from '../renderer/renderer.ts'

function cameraArea(area: Rectangle, camera?: EditorView2D | null) {
  if (!camera) return area
  const width = area.width / camera.zoom,
    height = area.height / camera.zoom
  return { left: camera.position2D.x - width / 2, top: camera.position2D.y - height / 2, width, height }
}
const project =
  (area: Rectangle, size: { width: number; height: number }) =>
  ({ x, y }: Place) => ({
    x: ((x - area.left) * size.width) / area.width,
    y: ((y - area.top) * size.height) / area.height,
  })

// Turn the stage around its vertical axis. Spread is the distance between sheets in world units per unit of depth.
function layers(area: Rectangle, spread: number, renderer: Renderer) {
  const { pixelsPerUnit } = renderer.shared(stage2D)
  const angle = Math.PI / 6
  const cosine = Math.cos(angle)
  const sine = Math.sin(angle)
  const centre = area.left + area.width / 2
  const across = 2 / area.width
  const separation = pixelsPerUnit * spread
  const depth = Math.max(1, ...Array.from(started(renderer).planes.layers.values(), (layer) => Math.abs(layer.depth)))
  // Fit even the outermost sheet in the common [0, 1] clip interval on both backends.
  const range = (2 * (area.width + depth * separation)) / cosine
  const matrix = [
    cosine * across,
    0,
    sine / range,
    0,
    0,
    -2 / area.height,
    0,
    0,
    sine * separation * across,
    0,
    (-cosine * separation) / range,
    0,
    -centre * cosine * across,
    1 + (2 * area.top) / area.height,
    0.5 - (centre * sine) / range,
    1,
  ]
  const offset = (point: Place) => ({
    x: centre + (point.x - centre) * cosine + ('z' in point ? point.z : 0) * separation * sine,
    y: point.y,
  })
  return { area, matrix, depth: true, offset }
}

function open(renderer: Renderer) {
  const live = started(renderer)
  const { renderer: device } = live.cards.owner
  const canvas = renderer.shared(stage2D).canvas
  const state: { camera?: EditorView2D | null } = {}
  const selection = handles(renderer)
  const layer = editorLayer(renderer, canvas, () => {
    const cards = live.cards.fork()
    return {
      draw({ area, view }, width, height) {
        const tilted =
          view.type === 'layers' ? layers(cameraArea(live.area, view.view), view.spread, renderer) : undefined
        const seen: PictureView =
          tilted ?? (view.type === 'flat' ? flatView(cameraArea(live.area, view.view)) : gameView(live))
        device.setSize(width, height, false)
        cards.draw(
          live.pool,
          live.used,
          seen,
          live.background,
          { width, height, tick: live.frame, tickProgress: renderer.tickProgress, milliseconds: renderer.milliseconds },
          renderer,
        )
        const place = project(seen.area, area)
        const point = tilted ? (position: Place) => place(tilted.offset(position)) : place
        return {
          pick: cards.pick(live.pool, live.used, seen, { width, height }, true),
          project: point,
          outline: selection.outline(point, view.type === 'game'),
        }
      },
      destroy: () => cards.destroy(true),
    }
  })
  live.beforePresent = (game) => {
    const { width, height } = canvas
    const seen = state.camera ? flatView(cameraArea(live.area, state.camera)) : game
    try {
      selection.begin()
      const point = project(seen.area, { width: canvas.clientWidth || width, height: canvas.clientHeight || height })
      layer.draw({ project: point, outline: selection.outline(point, seen === game) })
    } finally {
      if (canvas.width !== width || canvas.height !== height) device.setSize(width, height, false)
    }
    return seen
  }
  let disconnect: (() => void) | undefined
  return {
    state,
    shapes: selection.shapes,
    connect(move: Move) {
      disconnect = selection.connect(move)
    },
    reset() {
      selection.begin()
      state.camera = null
      layer.reset()
    },
    stop() {
      disconnect?.()
      layer.reset()
    },
  }
}
const editorKey = /* @__PURE__ */ rendererShared('editor2D', {
  create: open,
  shutdown: (value) => value.reset(),
  stop: (value) => value.stop(),
})
/**
 * Sets the editor view or clears it to restore the game camera.
 * @param renderer - Renderer for the current view.
 * @param view - Camera override with positive zoom, or null.
 */
export function editorCamera2D(renderer: Renderer, view: EditorView2D | null) {
  if (view && !(view.zoom > 0)) throw RangeError('Give the editor camera a positive zoom.')
  renderer.shared(editorKey).state.camera = view
}
/**
 * Adds 2D editing tools to the engine.
 * @param options - Optional handler for moving objects.
 */
export function editorModule2D(options: { move?: Move } = {}): Module {
  return {
    name: 'editor2D',
    needs: ['2d'],
    build(engine) {
      engine.shared(editorKey)
    },
    async openRenderer(renderer) {
      const session = renderer.shared(editorKey)
      if (options.move) session.connect(options.move)
    },
  }
}
