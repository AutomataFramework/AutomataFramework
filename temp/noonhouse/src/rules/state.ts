import type { Simulation, SimulationView, Vector3D } from '@automataframework/core'
import type { FollowLookCamera } from '@automataframework/3d/scene'
import type { FloatingCapsule3D } from '@automataframework/physics'
import type { Kind } from './plan.ts'

export type Thing = {
  id: string
  kind: Kind
  position3D: Vector3D
  /** Steps of 22.5 degrees. A mirror shines on both faces, so 8 steps bring it back. */
  turn: number
  /** The angle that is drawn, in the same steps. It follows `turn` and never wraps. */
  shown: number
}
export type Ray = { from3D: Vector3D; to3D: Vector3D; heading: number }
/** `lit` counts ticks of light. `open` goes from 0 to 1. */
type Door = { id: string; lit: number; woken: boolean; open: number }
type Gate = { id: string; pressed: boolean; sunk: number; open: number }
type Flower = { id: string; lit: number }
/** The place in front of the player where a held thing would land. */
export type Aim = { position3D: Vector3D; clear: boolean }

export type House = {
  player: FloatingCapsule3D
  camera: FollowLookCamera
  feet3D: Vector3D
  stride: number
  things: Thing[]
  held: string | null
  /** The thing in reach and in view. */
  near: string | null
  aim: Aim | null
  cart: { x: number; speed: number }
  rays: Ray[]
  doors: Door[]
  gates: Gate[]
  flowers: Flower[]
  /** The tick the dial woke, or -1. */
  noonAt: number
  seconds: number
  turns: number
}
export type Play = Simulation<House>
export type PlayView = SimulationView<House>

export const flatDistance = (one: Vector3D, two: Vector3D) => Math.sqrt((one.x - two.x) ** 2 + (one.z - two.z) ** 2)
export const heldThing = <One extends { readonly id: string }>({
  things,
  held,
}: {
  readonly things: readonly One[]
  readonly held: string | null
}) => things.find(({ id }) => id === held)
