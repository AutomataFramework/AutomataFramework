import { rendererShared, type Renderer, type Module } from '@automataframework/core'
import type { CameraView3D } from '../figure-draw/frame.ts'
import type { Surface3D } from '../stage/stage.ts'
import { render3D } from './module.ts'

type Session = { camera?: CameraView3D | null; reset?(): void }
let key: import('@automataframework/core').RendererKey<Session> | undefined
function editorKey() {
  return (key ??= rendererShared<Session>('editor3D', {
    create: () => ({}),
    shutdown: (value) => value.reset?.(),
    stop: (value) => value.reset?.(),
  }))
}
export function editorCamera3D(renderer: Renderer, view: CameraView3D | null) {
  if (view?.projection.type === 'orthographic') throw Error('The editor currently needs a perspective camera.')
  renderer.shared(editorKey()).camera = view
}
export function editorModule3D(): Module {
  return {
    name: 'editor3D',
    needs: ['3d'],
    build(engine) {
      engine.shared(editorKey())
    },
    async openRenderer(renderer) {
      const { install } = await import('./overlay.ts')
      const session = renderer.shared(editorKey())
      session.reset = install(renderer, renderer.shared(render3D) as Surface3D, () => session.camera)
    },
  }
}
