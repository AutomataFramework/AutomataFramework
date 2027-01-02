// Everything the game keeps while someone plays.
import type { Simulation, SimulationView, Vector3D } from '@automataframework/core'
import { nodeAt, paths } from '../course.ts'
import { type Bead, type Crock, type Jar, type Lid, hangBeads, lamps, setCrocks, setJars, setLids } from '../things.ts'
import { type Eye, firstEye } from './chase.ts'

export type Hero = {
  /** Which path she is on, or -1 in the air. */
  path: number
  s: number
  /** Metres a second along the path. Negative runs back. */
  speed: number
  /** Her feet, in path space. */
  at: Vector3D
  vx: number
  vy: number
  up: Vector3D
  way: Vector3D
  /** How far her picture still is from the path in depth. It fades after a landing. */
  aside: number
  facing: 1 | -1
  /** The way her body faces while she turns round, from -1 to 1. */
  turn: number
  curled: boolean
  /** Wound up on the spot, from 0 to 1. */
  wound: number
  /** Whether a jump can still be cut short, and whether a dart is left. */
  rising: boolean
  dartAt: number
  darted: boolean
  hurtAt: number
  /** Ticks in which the stick does nothing. */
  dazed: number
  jumpedAt: number
  landedAt: number
  thrownAt: number
  /** Turns of the legs, or of the ball. */
  stride: number
  braking: boolean
  /** Which loops, by path and number, she has gone over the top of. */
  topped: readonly string[]
}
export type Course = {
  hero: Hero
  eye: Eye
  beads: Bead[]
  crocks: Crock[]
  lids: Lid[]
  jars: Jar[]
  carried: number
  best: number
  takenAt: number
  strung: number
  /** The last hit that scattered beads: when, where and how many. */
  spill: { at: number; x: number; y: number; count: number }
  embers: number
  lamp: number
  lampAt: number
  lostAt: number
  homeAt: number
  seconds: number
  broken: number
}
export type Play = Simulation<Course> & { game: Course }
export type PlayView = SimulationView<Course>

export const ago = (now: number, then: number) => (then < 0 ? Infinity : now - then)
export function heroAt(path: number, s: number): Hero {
  const { at, way, up } = nodeAt(paths[path]!, s)
  return {
    path,
    s,
    speed: 0,
    at,
    vx: 0,
    vy: 0,
    up,
    way,
    aside: 0,
    facing: 1,
    turn: 1,
    curled: false,
    wound: 0,
    rising: false,
    dartAt: -1,
    darted: false,
    hurtAt: -1,
    dazed: 0,
    jumpedAt: -1,
    landedAt: -1,
    thrownAt: -1,
    stride: 0,
    braking: false,
    topped: [],
  }
}
/** Loops that lie behind someone who starts here. */
export const toppedBefore = (x: number) =>
  paths.flatMap(({ loops }, path) => loops.flatMap((loop, index) => (loop.x < x ? [path + '/' + index] : [])))

export function newCourse(lamp = 0): Course {
  const { path, s } = lamps[lamp]!
  const hero = heroAt(path, s)
  hero.topped = toppedBefore(hero.at.x)
  return {
    hero,
    eye: firstEye(hero.at),
    beads: hangBeads(),
    crocks: setCrocks(),
    lids: setLids(),
    jars: setJars(),
    carried: 0,
    best: 0,
    takenAt: -1,
    strung: 0,
    spill: { at: -1, x: 0, y: 0, count: 0 },
    embers: 3,
    lamp,
    lampAt: -1,
    lostAt: -1,
    homeAt: -1,
    seconds: 0,
    broken: 0,
  }
}
