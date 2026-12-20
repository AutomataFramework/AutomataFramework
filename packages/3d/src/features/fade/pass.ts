import type { GraphicsBackend3D } from '../backend/backend.ts'
import type { drawing3D } from '../draw/draw.ts'
type Render = ReturnType<typeof drawing3D>['render']
export function fadePass3D(backend: GraphicsBackend3D, objects: ReturnType<Render>) {
  if (objects.length)
    backend.drawFaded(
      objects.toSorted((first, second) => second.distance - first.distance || first.owner - second.owner),
    )
}
