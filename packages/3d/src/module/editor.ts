import { pickViews, type PlacedThing, rendererShared, type Renderer, type Module } from '@automataframework/core'
import type { CameraView } from '../figure-draw/frame.ts'
import type { Surface } from '../stage/stage.ts'
import { render } from './module.ts'

type Session = { shapes?(pane?: string): PlacedThing[]; camera?: CameraView | null; reset?(): void }
const editorKey = /* @__PURE__ */ rendererShared<Session>('editor3D', {
  create: () => ({}),
  shutdown: (value) => value.reset?.(),
  stop: (value) => value.reset?.(),
})
/**
 * Overrides the 3D editor view or restores the game view.
 * @param renderer - Renderer for the current view.
 * @param view - Editor camera or null.
 */
export function editorCamera3D(renderer: Renderer, view: CameraView | null) {
  renderer.shared(editorKey).camera = view
}
/** Adds 3D scene editing to the engine. */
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
        const stage = renderer.shared(render) as Surface & { scene?: import('../scene/resolve.ts').ResolvedScene }
        return (view?.mesh?.shapes() ?? []).map(({ owner, low, high }) => {
          const thing = stage.scene?.objects[owner - 1]?.id ?? String(owner)
          return { thing, label: thing, low, high }
        })
      }
      session.reset = install(renderer, renderer.shared(render) as Surface, () => session.camera)
    },
  }
}
