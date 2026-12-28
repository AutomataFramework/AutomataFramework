import type { Node } from 'three/webgpu'
/** Scratch values for one drawn copy. Bone rows are writable before skinning. */
export type DeformFrame = {
  readonly figure: string
  readonly tick: number
  readonly lessMotion: boolean
  readonly bones: Float32Array
  readonly offsets: Float32Array
  readonly morphs: Record<string, number>
}
/** A vertex in rest space before skinning, or model space afterwards. */
export type DeformPoint = {
  readonly position: Node<'vec3'>
  readonly normal: Node<'vec3'>
  readonly region: Node<'uint'>
}
/** A deterministic CPU update or vertex transform, ordered by stage, order and id. */
export type FigureDeformer = {
  readonly id: string
  readonly stage: 'beforeSkin' | 'afterSkin'
  readonly order: number
  update?(frame: DeformFrame): void
  node?(point: DeformPoint): DeformPoint
}
