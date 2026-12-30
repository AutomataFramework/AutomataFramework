import { type Impact, type Simulation, event, trait } from '@automataframework/core'

/** The floe is nine tiles across, in the middle of a 240 by 240 picture. */
export const across = 9
export const tile = 20
export const edge = 30
export const middle = { x: 120, y: 120 }
export const roundsToWin = 3

/** Open water, whole ice, or cracked ice: the tick it sinks. */
export const water = -1
export const ice = 0

export type Floe = {
  phase: 'ready' | 'fight' | 'over' | 'crown'
  /** The tick the phase ends, but for a fight, which ends when somebody gets wet. */
  until: number
  round: number
  scores: [number, number]
  /** The place that won the last round, or -1. */
  winner: number
  tiles: number[]
  crackAt: number
  fish: { x: number; y: number } | null
  fishAt: number
  /** One player began alone, so the second penguin plays itself. */
  alone: boolean
  /** Somebody is away, so nothing moves until they are back. */
  held: boolean
  /** Shoves that landed, for the tests and the end of a match. */
  shoves: number
}
export type Play = Simulation<Floe>

export const newPenguin = () => ({
  place: 0,
  facing: { x: 1, y: 0 },
  /** Ticks the slide has been wound up for. */
  charge: 0,
  slideUntil: 0,
  dizzyUntil: 0,
  /** Fish eaten this round. Each makes the penguin rounder and harder to shove. */
  fish: 0,
  /** The tick the penguin fell in, or 0. */
  wetAt: 0,
  /** How long the penguin that plays itself means to wind up. */
  patience: 0,
})
export const penguin = trait('penguin', newPenguin)

export const bodyOf = (place: number) => `penguin-${place}`
export const radiusOf = (fish: number) => 8 + fish * 1.5

export const Moments = Object.freeze({
  slide: event<Impact>('slide'),
  shove: event<Impact>('shove'),
  crack: event<Impact>('crack'),
  sink: event<Impact>('sink'),
  gulp: event<Impact>('gulp'),
  splash: event<Impact>('splash'),
  go: event<Impact>('go'),
  crown: event<Impact>('crown'),
})
