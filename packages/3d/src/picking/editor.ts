import { pickViews, type Renderer, type PickView } from '@automataframework/core'
import type { Ray, RayCollision } from '../primitives/rays.ts'
export type MeshView = PickView & { mesh(ray: Ray, owner: number): RayCollision }
export function editorRay(renderer: Renderer, ray: Ray, owner: number, pane?: string): RayCollision {
  const views = pickViews(renderer)
  const view = (pane === undefined ? views.main : views.panes.get(pane))?.view
  return view && 'mesh' in view ? (view as MeshView).mesh(ray, owner) : null
}
