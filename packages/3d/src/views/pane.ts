import { clamp, type Renderer, type Place, type PaneRenderer } from '@automataframework/core'
import { projection, type CameraView, type Shot } from '../cameras/camera.ts'
import { transform, type Matrix4 } from '../geometry/matrix.ts'
import type { Surface } from '../stage/stage.ts'
import { viewRecord } from './view.ts'

export function plan(camera: CameraView, cutAt?: number): CameraView {
  if (camera.projection.type !== 'orthographic') throw Error('A plan needs an orthographic camera.')
  const { position3D } = camera
  const near = cutAt === undefined ? camera.near : clamp(position3D.y - cutAt, camera.near, camera.far)
  if (!(near < camera.far)) throw new RangeError('Cut the plan before the far plane.')
  return {
    ...camera,
    target3D: { ...position3D, y: position3D.y - 1 },
    up3D: { x: 0, y: 0, z: -1 },
    near,
  }
}
export function project(matrix: Matrix4, width: number, height: number) {
  return (point: Place) => {
    if (!('z' in point)) return point
    const { x, y, z, w } = transform(matrix, point)
    return { x: ((1 + x / w) * width) / 2, y: ((1 - y / w) * height) / 2, depth: z / w }
  }
}

export function renderPane3D(
  stage: Surface,
  renderer: Renderer,
  game: () => Shot,
  find: (id: string) => number,
): PaneRenderer {
  const view = viewRecord(stage, renderer)
  const { owner, pipelines } = stage.views
  return {
    draw(pane, width, height) {
      const shot =
        pane.view.type === 'plan'
          ? plan(pane.view.camera, pane.view.cutAt)
          : pane.view.type === 'free'
            ? pane.view.camera
            : game()
      const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
      owner.renderer.setSize(width, height, false)
      const pick = view.draw(matrix, shot, pipelines)
      return {
        pick,
        project: project(matrix, pane.area.width, pane.area.height),
        read: async () => ({ ...(await view.read()), find }),
      }
    },
    destroy: () => view.close(),
  }
}
