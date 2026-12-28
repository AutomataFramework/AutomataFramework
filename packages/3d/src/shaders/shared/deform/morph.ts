import type { Node } from 'three/webgpu'
import { attachment } from '../../../geometry/attachment.ts'
import type { Triple } from '../records.ts'

export type Point = { readonly position: Triple; readonly normal: Triple; readonly region: Node<'uint'> }
export const deltas = attachment<Point, Triple>()
export function morphPoint(point: Point) {
  return { ...point, position: point.position.add(deltas.get(point)!) }
}
