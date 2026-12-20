import { trait } from '@automataframework/core'

/** The game's own numbers, kept in the store (`state.game`): how many yellow boxes were reached. */
export type Progress = { reached: number }
/** What `public/content/level.json` holds: each spot the yellow box goes to, in order. */
export type Level = { goals: [number, number][] }

/** The white capsule the player walks. */
export const player = trait('player')
/** The yellow box to reach. Each time it is reached, it jumps to its next spot. */
export const goal = trait('goal')
