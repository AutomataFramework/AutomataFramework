import type { Keepsake, Kind } from '../place.ts'
import type { Simulation, SimulationView } from '@automataframework/core'

/** 0 looks at the camera and each step turns an eighth to the right of the picture: 2 is right, 4 away, 6 left. */
type Face = number
type Ring = { x: number; z: number; at: number }
export type Somebody = {
  kind: Kind
  place: number
  x: number
  z: number
  home: { x: number; z: number }
  face: Face
  stride: number
  /** What they do now, and the tick they stop. */
  doing: 'stand' | 'walk' | 'look'
  until: number
  way: { x: number; z: number }
}
export type Night = {
  folk: Somebody[]
  /** Which place Oti is in. */
  place: number
  x: number
  z: number
  high: number
  face: Face
  /** Metres walked, which picks the step to show. 0 means standing. */
  stride: number
  wading: boolean
  worn: 'plain' | Keepsake
  /** The tick of the last change of clothes. */
  changed: number
  found: Keepsake[]
  /** What already lies in the bowl. */
  given: Keepsake[]
  morning: boolean
  /** The music that plays. */
  song: string
  /** Where Oti is on the way to, and the tick they get there. */
  trip?: { place: number; x: number; z: number; face: Face; at: number } | undefined
  /** How long something has had its eye on Oti, in ticks. */
  seen: number
  /** How far the camera is behind Oti. */
  behind: { x: number; z: number }
  rings: Ring[]
  /** Eighths of a turn the player has asked the camera for, and how far round it is, in radians. */
  turn: number
  yaw: number
}
export type Play = Simulation<Night>
export type PlayView = SimulationView<Night>
