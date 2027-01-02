import {
  type Entity,
  type Impact,
  type RuleMemory,
  type Simulation,
  type Vector2D,
  createRuleMemory,
  event,
  trait,
} from '@automataframework/core'
import { type Levels, createLevels } from '@automataframework/extensions/levels'
import { type Life, createLife } from '@automataframework/extensions/life'
import type { FloatingCapsule2D } from '@automataframework/physics/2d'
import { type Level, levels, tile } from './levels.ts'

/** The whole save, apart from the things standing in the level. The extensions read `life`, `levels` and `rules`. */
export type Voyage = {
  life: Life
  levels: Levels
  rules: RuleMemory
  sea: Sea
  /** Tries left after losing every heart: signal flags to be fetched back with. */
  flags: number
  pearls: string[]
  pages: number
  rings: number
  /** Ticks of play. */
  time: number
  lamps: string[]
  /** The front of the Undertow, in pixels from the left. */
  dark: { x: number; from: number }
  /** The level whose rock and rafts are in the physics. */
  built: string
  /** The tick the last bell was reached, or 0. */
  homeAt: number
}
type Sea = { y: number; speed: number; high: boolean; rungAt: number }
export type Play = Simulation<Voyage>

export const levelOf = (id: string): Level => levels.find((level) => level.id === id) ?? levels[0]!
export const lowSea = (level: Level) => level.low * tile
export const highSea = (level: Level) => level.high * tile

export const newVoyage = (): Voyage => ({
  life: createLife(4, { level: levels[0]!.id, position2D: { x: 0, y: 0 } }),
  levels: createLevels(levels[0]!.id),
  rules: createRuleMemory(),
  sea: { y: lowSea(levels[0]!), speed: 0, high: false, rungAt: -100 },
  flags: 3,
  pearls: [],
  pages: 0,
  rings: 0,
  time: 0,
  lamps: [],
  dark: { x: -400, from: 0 },
  built: '',
  homeAt: 0,
})

export const newKeeper = () => ({
  capsule: null as FloatingCapsule2D | null,
  facing: 1,
  swimming: false,
  grounded: false,
  velocity: { x: 0, y: 0 } as Vector2D,
  /** Water and hurts leave the keeper alone until these ticks. */
  leapUntil: 0,
  knockedUntil: 0,
  strokeUntil: 0,
  /** A bounce goes to its full height without holding Jump. */
  bounceUntil: 0,
  rungAt: -100,
  landedAt: -100,
  stride: 0,
})
export const keeper = trait('keeper', newKeeper)

/** Everything that leaves with its level. */
export const placed = trait('placed')
export const crab = trait('crab', { from: 0, to: 0, way: 1, tucked: false as boolean })
export const jelly = trait('jelly', { home: 0, floor: 0, speed: 0, dry: false as boolean, squashedAt: -100 })
export const raft = trait('raft', { id: '', least: 0, most: 0 })
export const gate = trait('gate', { id: '', high: false as boolean, open: false as boolean, rows: 1, movedAt: -100 })
export const urchin = trait('urchin')
export const pearl = trait('pearl', { id: '' })
export const page = trait('page', { id: '' })
export const tip = trait('tip', { id: '' })
/** The bell at the end of the voyage. */
export const lastBell = trait('lastBell')
/** What the camera follows. */
export const eye = trait('eye')

/** What the feel table in public/config/feel.json answers. */
export const Moments = Object.freeze({
  ring: event<Impact>('ring'),
  settle: event<Impact>('settle'),
  splash: event<Impact>('splash'),
  leap: event<Impact>('leap'),
  stroke: event<Impact>('stroke'),
  bounce: event<Impact>('bounce'),
  sting: event<Impact>('sting'),
  pearl: event<Impact>('pearl'),
  page: event<Impact>('page'),
  lamp: event<Impact>('lamp'),
  gate: event<Impact>('gate'),
  exit: event<Impact>('exit'),
  home: event<Impact>('home'),
})

export const keeperOf = (simulation: Play): Entity | undefined =>
  simulation.query(keeper)[Symbol.iterator]().next().value
