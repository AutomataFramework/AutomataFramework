import type { Vector3D } from '../maths/vector-3d.ts'

export type WorldHit3D = {
  distance: number
  position3D: Vector3D
  normal3D: Vector3D
  /** The id of the body that was hit, and the ground name of the shape that was hit. */
  body: string
  ground: string
}
export type WorldAsk3D = { mask?: readonly string[]; skip?: readonly string[] }
export type WorldQuery3D = {
  /** Straight down from a place, at most `reach` far. */
  ground(position3D: Vector3D, reach: number, ask?: WorldAsk3D): WorldHit3D | null
  /** A ball of `radius` moved from one place to another. */
  sweep(from3D: Vector3D, to3D: Vector3D, radius: number, ask?: WorldAsk3D): WorldHit3D | null
  /** The first thing between two places, or null when one sees the other. */
  sight(from3D: Vector3D, to3D: Vector3D, ask?: WorldAsk3D): WorldHit3D | null
  /** The ids of the sensors that hold a place, sorted. */
  areasAt(position3D: Vector3D): string[]
}
