import { drawGizmo, type Renderer, type GizmoStyle, type Vector2D } from '@automataframework/core'
export function drawGizmoLine2D(
  renderer: Renderer,
  from: Vector2D,
  to: Vector2D,
  style?: GizmoStyle & { width?: number },
) {
  drawGizmo(renderer, { type: 'line', from, to, width: style?.width ?? 1 }, style)
}
export function drawGizmoBox2D(renderer: Renderer, low: Vector2D, high: Vector2D, style?: GizmoStyle) {
  drawGizmo(renderer, { type: 'box', low, high }, style)
}
export function drawGizmoText2D(renderer: Renderer, at: Vector2D, text: string, style?: GizmoStyle) {
  drawGizmo(renderer, { type: 'label', at, text }, style)
}
