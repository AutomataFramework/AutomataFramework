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

export function plan(camera: CameraView3D, cutAt?: number): CameraView3D {
  if (camera.projection.type !== 'orthographic') throw Error('A plan needs an orthographic camera.')
  const { position3D } = camera
  const near = cutAt === undefined ? camera.near : Math.max(camera.near, position3D.y - cutAt)
  if (!(near < camera.far)) throw new RangeError('Cut the plan before the far plane.')
  return {
    ...camera,
    target3D: { ...position3D, y: position3D.y - 1 },
    up3D: { x: 0, y: 0, z: -1 },
    near,
  }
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
    return { shot: active, matrix: projection3D(active, size, view), projection: active.projection }
  }
  const layer = editorLayer(renderer, canvas, () => {
    let tick = 0
    const targets = targetSet(owner.texture, () => tick)
    const view = graphView({ ...owner, targets }, [], now, filters, () => motionLevel(renderer), true)
    return {
      draw(pane, width, height) {
        tick++
        const shot =
          pane.view.type === 'plan'
            ? plan(pane.view.camera, pane.view.cutAt)
            : pane.view.type === 'free'
              ? pane.view.camera
              : game
        const matrix = projection3D(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
        const draws = list(matrix, () => {})
        device.setSize(width, height, false)
        view.sync(pipelines, frame.quality)
        const pick = view.draw(draws, shot, frameHooks3D())
        return {
          pick,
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
