import type { FilterEntry, Json, ResourceUID, Vector2D } from '@automataframework/core'

/** Defines a scene layer's parallax, haze and response to light. */
export type Plane2D = {
  id: string
  parallax: number
  haze: number
  depth?: number
  castsShadow: boolean
  receivesLight: boolean
}

/** Describes one object in a scene's parent hierarchy. */
export type Object2D = {
  id: string
  parent?: string
  /** In the game's pixels. Left out, the thing stands at 0, 0. */
  position2D?: Vector2D
  /** Clockwise degrees in the parent frame. */
  rotation?: number
  scale?: number
  plane?: string
  visible?: boolean
  tags?: readonly string[]
  prefab?: string
  overrides?: Readonly<Record<string, Json>>
  components?: Readonly<Record<string, Json>>
}
/** Stores the objects, planes and visual settings of a 2D scene. */
export type Scene2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'scene2D'
  planes?: readonly Plane2D[]
  hazeColour?: string
  atmosphere?: string
  filters?: readonly FilterEntry[]
  camera?: string
  tilemaps?: readonly string[]
  prefabs?: Readonly<Record<string, { objects: readonly Object2D[] }>>
  objects: readonly Object2D[]
}
/** What a run may change about a thing. Its id stays, because everything finds it by that. */
export type SceneChange2D = Partial<Omit<Object2D, 'id'>>
