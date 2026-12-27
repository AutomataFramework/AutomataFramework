import type { Vector2D } from './vector-2d.ts'
import type { Vector3D } from './vector-3d.ts'

/** Describes a point of contact in a 3D query. */
export type WorldHit3D = {
  distance: number
  position3D: Vector3D
  normal3D: Vector3D
  /** The id of the body that was hit, and the ground name of the shape that was hit. */
  body: string
  ground: string
}
/** Filters a 3D query by layer and excluded bodies. */
export type WorldAsk3D = { mask?: readonly string[]; skip?: readonly string[] }
/** Spatial queries for ground, swept movement, sight lines and sensor areas in a 3D world. */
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

/** Describes a point of contact in a 2D query. */
export type WorldHit2D = {
  distance: number
  position2D: Vector2D
  normal2D: Vector2D
  /** The id of the body that was hit, and the ground name of the shape that was hit. */
  body: string
  ground: string
}
/** Filters a 2D query by layer and excluded bodies. */
export type WorldAsk2D = { mask?: readonly string[]; skip?: readonly string[] }
/** Queries the planar world for ground, obstructions and overlapping areas. */
export type WorldQuery2D = {
  /** Straight down from a place, at most `reach` far. */
  ground(position2D: Vector2D, reach: number, ask?: WorldAsk2D): WorldHit2D | null
  /** A circle of `radius` moved from one place to another. */
  sweep(from2D: Vector2D, to2D: Vector2D, radius: number, ask?: WorldAsk2D): WorldHit2D | null
  /** The first thing between two places, or null when one sees the other. */
  sight(from2D: Vector2D, to2D: Vector2D, ask?: WorldAsk2D): WorldHit2D | null
  /** The ids of the sensors that hold a place, sorted. */
  areasAt(position2D: Vector2D): string[]
}
