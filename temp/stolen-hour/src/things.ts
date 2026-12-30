import {
  type Impact,
  type RuleMemory,
  type Simulation,
  type SimulationView,
  type Vector2D,
  createRuleMemory,
  event,
  trait,
} from '@automataframework/core'
import type { BrainState } from '@automataframework/extensions/brains'
import { type Levels, createLevels } from '@automataframework/extensions/levels'
import { type Life, createLife } from '@automataframework/extensions/life'
import { type Blockers, type Walk, createWalk } from '@automataframework/extensions/paths'
import { type Sequences, createSequences } from '@automataframework/extensions/sequences'
import { type Talks, createTalks } from '@automataframework/extensions/talk'
import { spot } from './town.ts'

/** Which way somebody looks. `left` turns the sideways cells round. */
type Facing = { way: 'down' | 'up' | 'side'; left: boolean }
type Townsperson = {
  position2D: Vector2D
  walk: Walk
  brain: BrainState
  facing: Facing
  moving: boolean
}

/** The whole save, apart from the detectives. The extensions read `life`, `levels`, `rules` and `talks`. */
export type CaseFile = {
  life: Life
  levels: Levels
  rules: RuleMemory
  talks: Talks
  sequences: Sequences
  blockers: Blockers
  people: Record<string, Townsperson>
  lamps: string[]
  begun: boolean
  /** Ticks of play. It waits during talks and cutscenes, so nobody loses the case by reading slowly. */
  time: number
  /** The time on the ferry clock, in words. */
  clock: string
  coins: number
  clues: number
  /** The bun's quick step lasts until this time. */
  fastUntil: number
  babble: { line: string; left: number; voice: string }
  /** Ticks until the cart opens, or 0. */
  opening: number
  /** The notes about a new clue have the space above the detective until this tick. */
  quietUntil: number
  /** The tick the chime rang again, or 0. */
  rungAt: number
  /** The tick the case was lost, or 0. */
  lostAt: number
}
export type Play = Simulation<CaseFile>
export type Look = SimulationView<CaseFile>

const home: Readonly<Record<string, string>> = {
  mayor: 'square',
  odette: 'bakery',
  ivo: 'clockmaker',
  pell: 'stall',
  bram: 'pier',
  marla: 'gate',
}
/** These three have a routine in public/content. The others keep to their doors. */
export const routines = ['mayor', 'bram', 'marla'] as const

const townsperson = (at: string): Townsperson => ({
  position2D: spot(at),
  walk: createWalk(),
  brain: { stack: [], path: [], waitUntil: 0 },
  facing: { way: 'down', left: false },
  moving: false,
})

export const newCase = (): CaseFile => ({
  life: createLife(1, { level: 'market', position2D: spot('start') }),
  levels: createLevels('market'),
  rules: createRuleMemory(),
  talks: createTalks(),
  sequences: createSequences(),
  blockers: { version: 0, closed: {} },
  people: Object.fromEntries(Object.entries(home).map(([name, at]) => [name, townsperson(at)])),
  lamps: [],
  begun: false,
  time: 0,
  clock: '18:00',
  coins: 0,
  clues: 0,
  fastUntil: 0,
  babble: { line: '', left: 0, voice: 'voice-soft' },
  opening: 0,
  quietUntil: 0,
  rungAt: 0,
  lostAt: 0,
})

/** A player's detective. `picked` is which of the things in reach the next press is for. */
export const newDetective = (player = 0) => ({
  player,
  facing: { way: 'up', left: false } as Facing,
  stride: 0,
  moving: false,
  picked: 0,
})
export const detective = trait('detective', newDetective)
/** What the camera follows. */
export const eye = trait('eye')

/** What the feel table in public/config/feel.json answers. */
export const Moments = Object.freeze({
  step: event<Impact>('step'),
  clue: event<Impact>('clue'),
  light: event<Impact>('light'),
  coin: event<Impact>('coin'),
  munch: event<Impact>('munch'),
  equip: event<Impact>('equip'),
  door: event<Impact>('door'),
  chime: event<Impact>('chime'),
  wrong: event<Impact>('wrong'),
})

export function turn(facing: Facing, x: number, y: number) {
  if (!x && !y) return
  if (Math.abs(x) >= Math.abs(y)) {
    facing.way = 'side'
    facing.left = x < 0
  } else facing.way = y < 0 ? 'up' : 'down'
}
