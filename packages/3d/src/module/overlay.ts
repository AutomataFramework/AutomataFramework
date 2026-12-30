import { project, renderPane3D } from '../views/pane.ts'
import { editorLayer, type Renderer } from '@automataframework/core'
import type { Surface } from '../stage/stage.ts'
import { projection } from '../cameras/camera.ts'
import type { CameraView } from '../figure-draw/frame.ts'
import type { ResolvedScene } from '../scene/resolve.ts'

export function install(
  renderer: Renderer,
  stage: Surface & { scene?: ResolvedScene },
  camera: () => CameraView | null | undefined,
) {
  const {
    views: { owner, tail },
    canvas,
  } = stage
  const device = owner.renderer
  let game: Parameters<typeof projection>[0]
  const find = (thing: string) =>
    Number(thing) || (stage.scene?.objects.findIndex((item) => item.id === thing) ?? -1) + 1
  stage.projection = (shot, size, view) => {
    game = shot
    const active = camera()
    if (!active) return
    return { shot: active, matrix: projection(active, size, view), projection: active.projection }
  }
  const layer = editorLayer(renderer, canvas, () => renderPane3D(stage, renderer, () => game, find))
  tail.push({
    name: 'editor-overlay',
    reads: [],
    writes: [],
    build: () => ({}),
    update(frame) {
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
