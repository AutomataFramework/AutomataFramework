import { drawGizmo, type Renderer, type GizmoStyle, type Vector2D } from '@automataframework/core'
/** Mark a line in the 2D editor for one frame.
 * @param renderer - Current frame renderer.
 * @param from - Starting point.
 * @param to - Ending point.
 * @param style - Appearance and line width.
 * @example `drawGizmoLine2D(renderer, player, coin)`
 */
export function drawGizmoLine2D(
  renderer: Renderer,
  from: Vector2D,
  to: Vector2D,
  style?: GizmoStyle & { width?: number },
) {
  drawGizmo(renderer, { type: 'line', from, to, width: style?.width ?? 1 }, style)
}
/** Outline a rectangle in the 2D editor for one frame.
 * @param renderer - Current frame renderer.
 * @param low - Corner with the lowest coordinates.
 * @param high - Opposite corner.
 * @param style - Outline appearance.
 * @example `drawGizmoBox2D(renderer, player, guard)`
 */
export function drawGizmoBox2D(renderer: Renderer, low: Vector2D, high: Vector2D, style?: GizmoStyle) {
  drawGizmo(renderer, { type: 'box', low, high }, style)
}
/** Label a point in the 2D editor for one frame.
 * @param renderer - Current frame renderer.
 * @param at - Label position.
 * @param text - Words to show.
 * @param style - Label appearance.
 * @example `drawGizmoText2D(renderer, coin, 'Coin')`
 */
export function drawGizmoText2D(renderer: Renderer, at: Vector2D, text: string, style?: GizmoStyle) {
  drawGizmo(renderer, { type: 'label', at, text }, style)
}
