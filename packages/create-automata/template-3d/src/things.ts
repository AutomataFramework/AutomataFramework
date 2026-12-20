import type { ShoulderCamera3D } from '@automataframework/3d/scene'
import { trait, type Vector3D } from '@automataframework/core'

/** Progress and camera state travel together in saves and replays. */
export type Progress = {
  reached: number
  camera: ShoulderCamera3D
  previous: Vector3D
  facing3D: Vector3D
}
/** What `public/content/level.json` holds: each spot the yellow box goes to, in order. */
export type Level = { goals: [number, number][] }

/** The white capsule the player walks. */
export const player = trait('player')
/** The yellow box to reach. Each time it is reached, it jumps to its next spot. */
export const goal = trait('goal')
