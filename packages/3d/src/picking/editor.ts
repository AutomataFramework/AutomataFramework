import { pickViews, type Renderer, type PickView } from '@automataframework/core'
import type { Ray, RayCollision } from '../primitives/rays.ts'
export type MeshView = PickView & { mesh(ray: Ray, owner: number): RayCollision }
/**
 * Tests a picking ray against the editor view.
 * @param renderer - Renderer for the current view.
 * @param ray - World ray to cast.
 * @param owner - Owner to test.
 * @param pane - Editor pane to query.
 */
export function editorRay(renderer: Renderer, ray: Ray, owner: number, pane?: string): RayCollision {
  const views = pickViews(renderer)
  const view = (pane === undefined ? views.main : views.panes.get(pane))?.view
  return view && 'mesh' in view ? (view as MeshView).mesh(ray, owner) : null
}
