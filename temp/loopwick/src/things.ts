import { type Impact, type Vector2D, event, sharedDeepMap, ticksFromSeconds, trait } from '@automataframework/core'

/** The glade is a circle in the middle of the size in public/automata.json. */
export const glade = { middle: { x: 180, y: 180 }, radius: 166 } as const
export const nightTicks = ticksFromSeconds(90)
export const fullLight = 100
/** Dawn or darkness plays out for this long before the end screen. */
export const endingTicks = ticksFromSeconds(1.6)

/** What the HUD and the end screens read. A save keeps all of this. */
export const night = sharedDeepMap('night', {
  light: 100,
  score: 0,
  /** Ticks until dawn. */
  left: 5400,
  caught: 0,
  bestLoop: 0,
  nextWave: 0,
  nextFirefly: 0,
  ending: '' as '' | 'dawn' | 'dark',
  endsAt: 0,
})

/** One player's ember and the thread behind it, oldest point first. */
export const ember = trait('ember', () => ({
  player: 0,
  heading: 0,
  aim: { x: 1, y: 0 } as Vector2D,
  thread: [] as Vector2D[],
  length: 300,
  hurtUntil: 0,
  dashUntil: 0,
  dashReady: 0,
}))

export type Kind = 'drifter' | 'snipper' | 'firefly'
export const shade = trait('shade', {
  kind: 'drifter' as Kind,
  speed: 0,
  phase: 0,
  waitUntil: 0,
  leavesAt: 0,
})

/** A closed loop drawing shut, with what it caught. */
export const closing = trait('closing', () => ({
  born: 0,
  loop: [] as Vector2D[],
  middle: { x: 0, y: 0 } as Vector2D,
  caught: [] as { x: number; y: number; kind: Kind }[],
  burned: false,
}))
export const closingTicks = 22

/** Points rising from a catch. */
export const rising = trait('rising', { born: 0, points: 0, count: 0 })
export const risingTicks = 54

/** What the feel table in public/config/feel.json answers. */
export const Moments = Object.freeze({
  caught: event<Impact>('caught'),
  empty: event<Impact>('empty'),
  burned: event<Impact>('burned'),
  firefly: event<Impact>('firefly'),
  bitten: event<Impact>('bitten'),
  snapped: event<Impact>('snapped'),
  cut: event<Impact>('cut'),
  dawn: event<Impact>('dawn'),
  dark: event<Impact>('dark'),
})
