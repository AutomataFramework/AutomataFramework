import { drawGizmo, type Renderer, type GizmoStyle, type Vector3D } from '@automataframework/core'
export function drawGizmoLine3D(
  renderer: Renderer,
  from: Vector3D,
  to: Vector3D,
  style?: GizmoStyle & { width?: number },
) {
  drawGizmo(renderer, { type: 'line', from, to, width: style?.width ?? 1 }, style)
}
export function drawGizmoBox3D(renderer: Renderer, low: Vector3D, high: Vector3D, style?: GizmoStyle) {
  drawGizmo(renderer, { type: 'box', low, high }, style)
}
export function drawGizmoText3D(renderer: Renderer, at: Vector3D, text: string, style?: GizmoStyle) {
  drawGizmo(renderer, { type: 'label', at, text }, style)
}
export function drawGizmoSphere3D(renderer: Renderer, centre: Vector3D, radius: number, style?: GizmoStyle) {
  for (const facing of [
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: 0, z: 1 },
  ])
    drawGizmo(renderer, { type: 'ring', centre, radius, facing }, style)
}
