import type { Simulation, SimulationView, Vector3D } from '@automataframework/core'
import type { OrbitCamera } from '@automataframework/3d/scene'
import type { FloatingCapsule3D } from '@automataframework/physics'
import type { Walker3D } from '@automataframework/worlds'

/** `stone` is asleep. `listen` stands still with a sharper ear. */
export type Mood = 'stone' | 'patrol' | 'search' | 'listen' | 'chase'
export type Listener = Pick<Walker3D, 'position3D' | 'facing3D' | 'turn' | 'navigation'> & {
  id: string
  /** The baked mesh floats a little above the floor, so the statue stands here instead. */
  feet3D: Vector3D
  velocity3D: Vector3D
  mood: Mood
  /** Ticks left to stand still. */
  still: number
  leg: number
  heardAt: number
  walked: number
}
export type NoiseKind = 'step' | 'pebble' | 'gate'
export type Noise = {
  position3D: Vector3D
  loudness: number
  kind: NoiseKind
  tick: number
}
export type Song = { id: string; position3D: Vector3D; taken: boolean }
type Pebble = {
  id: string
  velocity3D: Vector3D
  position3D: Vector3D
  thrown: number
}
export type Yard = {
  player: FloatingCapsule3D
  feet3D: Vector3D
  speed: number
  /** Metres walked since the last footfall. */
  stride: number
  camera: OrbitCamera
  songs: Song[]
  carried: number
  pebbles: number
  thrown: Pebble[]
  tossed: number
  landing3D: Vector3D | null
  noises: Noise[]
  listeners: Listener[]
  /** The tick the gate began to rise, or -1. */
  openedAt: number
  /** The tick a Listener caught the player, or -1. */
  caughtAt: number
  alarms: number
  seconds: number
}
export type Play = Simulation<Yard>
export type PlayView = SimulationView<Yard>

export const at = (x: number, y: number, z: number): Vector3D => ({ x, y, z })
export const flatDistance = (one: Vector3D, two: Vector3D) => Math.sqrt((one.x - two.x) ** 2 + (one.z - two.z) ** 2)

export const start3D = at(6.2, 0, 0)
export const gate3D = at(9, 0, 0)
export const fountain3D = at(0, 0, 0)
/** Every light and the note it hums. Together they make one chord. */
export const songPlaces = [
  { id: 'song-1', position3D: at(-2.7, 0, 0.6), colour: '#ffd27a' },
  { id: 'song-2', position3D: at(7.6, 0.3, -8), colour: '#8fd8ff' },
  { id: 'song-3', position3D: at(-10.9, 0.3, -7.9), colour: '#c9a4ff' },
  { id: 'song-4', position3D: at(-10.9, 0.3, 2.1), colour: '#9dffb8' },
  { id: 'song-5', position3D: at(-7.8, 0, 4.9), colour: '#ff9fb4' },
] as const
export const listenerPlaces = [
  { id: 'listener-1', position3D: at(-7, 0, -1.5), mood: 'patrol' },
  { id: 'listener-2', position3D: at(0, 0, 4.9), mood: 'stone' },
] as const
