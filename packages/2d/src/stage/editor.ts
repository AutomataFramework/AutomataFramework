import {
  editorLayer,
  motionLevel,
  rendererShared,
  type Module,
  type Renderer,
  type EditorView2D,
  type Rectangle,
  type Place,
} from '@automataframework/core'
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

function open(renderer: Renderer) {
  const live = started(renderer)
  const { renderer: device } = live.cards.owner
  const canvas = renderer.shared(stage2D).canvas
  const state: { camera?: EditorView2D | null } = {}
  const layer = editorLayer(renderer, canvas, () => {
    const cards = live.cards.fork()
    return {
      draw({ area, view }, width, height) {
        const seen = cameraArea(live.area, view.type === 'flat' ? view.view : null)
        device.setSize(width, height, false)
        const motion = motionLevel(renderer)
        cards.draw(
          live.pool,
          live.used,
          seen,
          live.background,
          { width, height, tick: live.frame, tickProgress: renderer.tickProgress, milliseconds: renderer.milliseconds },
          { lessMotion: motion > 0, lessFlashing: motion === 2 },
        )
        return { project: project(seen, area) }
      },
      destroy: () => cards.destroy(true),
    }
  })
  live.beforePresent = () => {
    const { width, height } = canvas
    const seen = cameraArea(live.area, state.camera)
    try {
      layer.draw({
        project: project(seen, { width: canvas.clientWidth || width, height: canvas.clientHeight || height }),
      })
    } finally {
      if (canvas.width !== width || canvas.height !== height) device.setSize(width, height, false)
    }
    return seen
  }
  return { state, reset: layer.reset }
}
let key: import('@automataframework/core').RendererKey<ReturnType<typeof open>> | undefined
function editorKey() {
  return (key ??= rendererShared('editor2D', {
    create: open,
    shutdown: (value) => value.reset(),
    stop: (value) => value.reset(),
  }))
}
export function editorCamera2D(renderer: Renderer, view: EditorView2D | null) {
  if (view && !(view.zoom > 0)) throw RangeError('Give the editor camera a positive zoom.')
  renderer.shared(editorKey()).state.camera = view
}
export function editorModule2D(): Module {
  return {
    name: 'editor2D',
    needs: ['2d'],
    build(engine) {
      engine.shared(editorKey())
    },
    async openRenderer(renderer) {
      renderer.shared(editorKey())
    },
  }
}
