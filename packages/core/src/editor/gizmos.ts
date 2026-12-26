import type { Renderer } from '../engine/types.ts'
import type { OverlayMark, OverlayScene } from './types.ts'
export type GizmoStyle = { id?: string; layer?: string; colour?: string; behind?: 'faint' | 'hidden' | 'onTop' }
export type Gizmos3D = OverlayScene['marks'][number][]
export const gizmos = Symbol('frame gizmos')
type Drawing = Renderer & { [gizmos]?: Gizmos3D }
export function drawGizmo(renderer: Renderer, mark: OverlayMark, style?: GizmoStyle) {
  const drawing: Drawing = renderer
  drawing[gizmos]?.push({ ...mark, layer: 'gizmos', colour: '#ffffff', behind: 'onTop', ...style })
}
