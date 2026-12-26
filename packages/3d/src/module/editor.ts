import { pickViews, type PlacedThing, rendererShared, type Renderer, type Module } from '@automataframework/core'
import type { CameraView3D } from '../figure-draw/frame.ts'
import type { Surface3D } from '../stage/stage.ts'
import { render3D } from './module.ts'

type Session = { shapes?(pane?: string): PlacedThing[]; camera?: CameraView3D | null; reset?(): void }
const editorKey = /* @__PURE__ */ rendererShared<Session>('editor3D', {
  create: () => ({}),
  shutdown: (value) => value.reset?.(),
  stop: (value) => value.reset?.(),
})
export function editorCamera3D(renderer: Renderer, view: CameraView3D | null) {
  renderer.shared(editorKey).camera = view
}
export function editorModule3D(): Module {
  return {
    name: 'editor3D',
    needs: ['3d'],
    build(engine) {
      engine.shared(editorKey)
    },
    async openRenderer(renderer) {
      const { install } = await import('./overlay.ts')
      const session = renderer.shared(editorKey)
      session.shapes = (pane) => {
        const views = pickViews(renderer)
        const view = (pane ? views.panes.get(pane) : views.main)?.view as
          { mesh?: ReturnType<typeof import('../picking/meshes.ts').meshRays> } | undefined
        const stage = renderer.shared(render3D) as Surface3D & { scene?: import('../scene/resolve.ts').ResolvedScene3D }
        return (view?.mesh?.shapes() ?? []).map(({ owner, low, high }) => {
          const thing = stage.scene?.objects[owner - 1]?.id ?? String(owner)
          return { thing, label: thing, low, high }
        })
      }
      session.reset = install(renderer, renderer.shared(render3D) as Surface3D, () => session.camera)
    },
  }
}
