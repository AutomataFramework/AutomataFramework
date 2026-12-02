import { shape2D } from '@automataframework/2d'
import { trait } from '@automataframework/core'

/** The game's own numbers, kept in the store (`state.game`): how many yellow squares were reached. */
export type Progress = { reached: number }
/** What `public/content/level.json` holds: each spot the yellow square goes to, in order. */
export type Level = { goals: [number, number][] }

/** The white square the player walks. */
export const player = trait('player')
/** The yellow square to reach. Each time it is reached, it jumps to its next spot. */
export const goal = trait('goal')
/** A 16 by 16 square of one colour, which the 2d draw system draws. */
export const square = (color: string) => shape2D({ kind: 'rect', width: 16, height: 16, color })
