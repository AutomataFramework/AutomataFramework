import { editorLayer, motionLevel, type Renderer, type Place } from '@automataframework/core'
import { targetSet } from '@automataframework/core/render'
import type { Surface3D } from '../stage/stage.ts'
import { graphView } from '../stage/view.ts'
import { frameHooks3D } from '../stage/listener.ts'
import { projection3D } from '../cameras/camera.ts'
import type { CameraView3D } from '../figure-draw/frame.ts'
import { transform3D, type Matrix4 } from '../geometry/matrix.ts'
import type { ResolvedScene3D } from '../scene/resolve.ts'
import type { FrameView3D } from '../render-graph/types.ts'

function perspective(camera: CameraView3D) {
  if (camera.projection.type !== 'perspective') throw Error('An editor pane needs a perspective camera.')
  return { ...camera, fieldOfView: camera.projection.fieldOfView }
}
function project(matrix: Matrix4, width: number, height: number) {
  return (point: Place) => {
    if (!('z' in point)) return point
    const { x, y, z, w } = transform3D(matrix, point)
    return { x: ((1 + x / w) * width) / 2, y: ((1 - y / w) * height) / 2, depth: z / w }
  }
}
export function install(
  renderer: Renderer,
  stage: Surface3D & { scene?: ResolvedScene3D },
  camera: () => CameraView3D | null | undefined,
) {
  const {
    views: { owner, list, pipelines, tail, filters, now },
    canvas,
  } = stage
  const device = owner.renderer
  let frame: FrameView3D
  let game: Parameters<typeof projection3D>[0]
  const find = (thing: string) =>
    Number(thing) || (stage.scene?.objects.findIndex((item) => item.id === thing) ?? -1) + 1
  stage.projection = (shot, size, view) => {
    game = shot
    const active = camera()
    if (!active) return
    const current = perspective(active)
    return { shot: current, matrix: projection3D(current, size, view), projection: active.projection }
  }
  const layer = editorLayer(renderer, canvas, () => {
    let tick = 0
    const targets = targetSet(owner.texture, () => tick)
    const view = graphView({ ...owner, targets }, [], now, filters, () => motionLevel(renderer), true)
    return {
      draw(pane, width, height) {
        tick++
        const shot = pane.view.type === 'free' ? perspective(pane.view.camera) : game
        const matrix = projection3D(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
        const draws = list(matrix, () => {})
        device.setSize(width, height, false)
        view.sync(pipelines, frame.quality)
        view.draw(draws, shot, frameHooks3D())
        return {
          project: project(matrix, pane.area.width, pane.area.height),
          read: async () => ({ ...(await view.read()), find }),
        }
      },
      destroy: () => view.controls.close(),
    }
  })
  tail.push({
    name: 'editor-overlay',
    reads: [],
    writes: [],
    build: () => ({}),
    update(current) {
      frame = current
      const { width, height } = canvas
      try {
        layer.draw({
          project: project(frame.draws.projection, canvas.clientWidth || width, canvas.clientHeight || height),
          read: async () => ({ ...(await stage.readTargets()), find }),
        })
      } finally {
        if (canvas.width !== width || canvas.height !== height) device.setSize(width, height, false)
      }
    },
  })
  return layer.reset
}
