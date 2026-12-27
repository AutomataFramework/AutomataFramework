import type { Renderer } from '../engine/types.ts'
import type { OverlayMark, OverlayScene } from './types.ts'
/** Controls the appearance of a debugging mark. */
export type GizmoStyle = { id?: string; layer?: string; colour?: string; behind?: 'faint' | 'hidden' | 'onTop' }
/** Collects visual debugging marks. */
export type Gizmos = OverlayScene['marks'][number][]
export const gizmos = Symbol('frame gizmos')
type Drawing = Renderer & { [gizmos]?: Gizmos }
/**
 * Draws a debugging mark with the given style.
 * @param renderer - Renderer for the current view.
 * @param mark - Shape or annotation to draw.
 * @param style - Appearance overrides.
 */
export function drawGizmo(renderer: Renderer, mark: OverlayMark, style?: GizmoStyle) {
  const drawing: Drawing = renderer
  drawing[gizmos]?.push({ ...mark, layer: 'gizmos', colour: '#ffffff', behind: 'onTop', ...style })
}
