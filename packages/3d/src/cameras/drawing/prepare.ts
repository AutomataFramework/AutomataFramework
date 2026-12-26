import { rendererShared, type Renderer, type SimulationView } from '@automataframework/core'
import type { ResolvedScene3D } from '../../scene/resolve.ts'
import { cameraDrawing } from './adapter.ts'
import { frameOf, type CameraQuery } from './frame.ts'

export const drawnRig = rendererShared('drawn camera rig', {
  create: cameraDrawing,
  shutdown: (drawing) => drawing.reset(),
})
export function prepareRig(
  simulation: SimulationView,
  renderer: Renderer,
  scene?: ResolvedScene3D,
  query?: CameraQuery,
) {
  return renderer.shared(drawnRig).prepare(frameOf(simulation, renderer, scene, query), renderer)
}
