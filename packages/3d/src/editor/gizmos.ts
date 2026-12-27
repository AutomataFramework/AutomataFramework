import { drawGizmo, type Renderer, type GizmoStyle, type Vector3D } from '@automataframework/core'
/** Mark a line in the 3D editor for one frame.
 * @param renderer - Current frame renderer.
 * @param from - Starting point.
 * @param to - Ending point.
 * @param style - Appearance and line width.
 * @example `drawGizmoLine3D(renderer, low, high)`
 */
export function drawGizmoLine3D(
  renderer: Renderer,
  from: Vector3D,
  to: Vector3D,
  style?: GizmoStyle & { width?: number },
) {
  drawGizmo(renderer, { type: 'line', from, to, width: style?.width ?? 1 }, style)
}
/** Outline a box in the 3D editor for one frame.
 * @param renderer - Current frame renderer.
 * @param low - Corner with the lowest coordinates.
 * @param high - Opposite corner.
 * @param style - Outline appearance.
 * @example `drawGizmoBox3D(renderer, low, high)`
 */
export function drawGizmoBox3D(renderer: Renderer, low: Vector3D, high: Vector3D, style?: GizmoStyle) {
  drawGizmo(renderer, { type: 'box', low, high }, style)
}
/** Label a world position in the 3D editor for one frame.
 * @param renderer - Current frame renderer.
 * @param at - World position.
 * @param text - Words to show.
 * @param style - Label appearance.
 * @example `drawGizmoText3D(renderer, position3D, 'Door')`
 */
export function drawGizmoText3D(renderer: Renderer, at: Vector3D, text: string, style?: GizmoStyle) {
  drawGizmo(renderer, { type: 'label', at, text }, style)
}
/** Show a sphere as three rings in the 3D editor for one frame.
 * @param renderer - Current frame renderer.
 * @param centre - Centre of the sphere.
 * @param radius - Distance to each ring.
 * @param style - Ring appearance.
 * @example `drawGizmoSphere(renderer, centre, 1)`
 */
export function drawGizmoSphere(renderer: Renderer, centre: Vector3D, radius: number, style?: GizmoStyle) {
  for (const facing of [
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: 0, z: 1 },
  ])
    drawGizmo(renderer, { type: 'ring', centre, radius, facing }, style)
}
