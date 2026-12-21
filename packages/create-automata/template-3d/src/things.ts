import type { ShoulderCamera3D } from '@automataframework/3d/scene'
import { trait, type Vector3D } from '@automataframework/core'

/** Progress and camera state travel together in saves and replays. */
export type Progress = {
  reached: number
  camera: ShoulderCamera3D
  distance: number
  previous: Vector3D
  facing3D: Vector3D
}
/** What `public/content/level.json` holds: each spot the gold cube goes to, in order. */
export type Level = { goals: [number, number][] }

/** The base figure the player walks. */
export const player = trait('player')
/** The gold cube to reach. Each time it is reached, it jumps to its next spot. */
export const goal = trait('goal')
