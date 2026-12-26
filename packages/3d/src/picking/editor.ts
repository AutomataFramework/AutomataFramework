import { pickViews, type Renderer, type PickView } from '@automataframework/core'
import type { Ray3D, RayCollision3D } from '../primitives/rays.ts'
export type MeshView = PickView & { mesh(ray: Ray3D, owner: number): RayCollision3D }
export function editorRay3D(renderer: Renderer, ray: Ray3D, owner: number, pane?: string): RayCollision3D {
  const views = pickViews(renderer)
  const view = (pane === undefined ? views.main : views.panes.get(pane))?.view
  return view && 'mesh' in view ? (view as MeshView).mesh(ray, owner) : null
}
