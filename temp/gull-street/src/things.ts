import type { Simulation, SimulationView, Vector3D } from '@automataframework/core'

export const at = (x: number, y: number, z: number): Vector3D => ({ x, y, z })
export const flatDistance = (one: { x: number; z: number }, two: { x: number; z: number }) =>
  Math.sqrt((one.x - two.x) ** 2 + (one.z - two.z) ** 2)
/** The nearest way round from one angle to another, in radians. */
export const turnBetween = (from: number, to: number) => {
  const turn = to - from
  return turn - Math.round(turn / (2 * Math.PI)) * 2 * Math.PI
}

export type CarId = 'coupe' | 'chaser' | 'stroller' | 'parked'
export type Car = {
  id: CarId
  body: 'coupe' | 'sedan'
  hue: readonly [number, number, number]
  x: number
  y: number
  z: number
  vx: number
  vz: number
  yaw: number
  yawRate: number
  steer: number
  spin: number
  /** The body leans over its wheels. These are only for show, but they are stepped with the rest. */
  pitch: number
  pitchRate: number
  roll: number
  rollRate: number
  /** Metres a second along the car. */
  speed: number
  /** Metres a second sideways: how hard the tyres slide. */
  slide: number
  health: number
  brake: boolean
  driver: 'hero' | 'brisk' | 'stranger' | null
  /** Ticks left to back out of a corner. */
  backing: number
  stuck: number
  mark: number
}
export type PersonId = 'nettie' | 'brisk' | 'june' | 'abel' | 'wren' | 'otto'
export type Person = {
  id: PersonId
  x: number
  y: number
  z: number
  yaw: number
  vx: number
  vz: number
  mood: 'stand' | 'stroll' | 'leap' | 'down' | 'chase' | 'drive'
  until: number
  leg: number
}
type Hero = {
  x: number
  y: number
  z: number
  vx: number
  vz: number
  yaw: number
  car: CarId | null
  stride: number
  since: number
}
export type Eye = {
  yaw: number
  pitch: number
  distance: number
  /** Extra height, where a wall is close behind a car. */
  lift: number
  focus3D: Vector3D
  fieldOfView: number
  /** The tick the player last turned the camera by hand. */
  held: number
  turning: { x: number; y: number }
}
/** The job, in order. */
export type Stage = 'steal' | 'escape' | 'deliver' | 'done' | 'lost'
/** Marks left behind: tyre lines, smoke and splinters. Oldest first. */
export type Trace = {
  kind: 'smoke' | 'dust' | 'spark' | 'water'
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  tick: number
  size: number
}
type Skid = { x: number; z: number; yaw: number; long: number; strength: number }
export type Town = {
  stage: Stage
  /** A message name: what to do now. */
  task: string
  hero: Hero
  cars: Car[]
  people: Person[]
  eye: Eye
  /** How closely Sal's man follows, from 0 (lost you) to 1. */
  tail: number
  /** The same, as five dots. */
  near: number
  seen: boolean
  boxed: number
  /** Ticks Sal's man has been on the chase. He tires, so a slow driver still gets away. */
  chasing: number
  /** A message name: why it went wrong. */
  why: string
  endedAt: number
  seconds: number
  pay: number
  /** The coupe's health as four hearts. */
  hearts: number
  traces: Trace[]
  skids: Skid[]
  hydrantAt: number
}
export type Play = Simulation<Town>
export type PlayView = SimulationView<Town>
export const carOf = (game: Town, id: CarId) => game.cars.find((car) => car.id === id)!
export const personOf = (game: Town, id: PersonId) => game.people.find((person) => person.id === id)!
/** Where the player is, on foot or in a car. */
export const whereabouts = ({ hero, cars }: Town) => (hero.car ? cars.find((car) => car.id === hero.car)! : hero)

export const garage = { x: 34.4, z: -8.5 }
export const beforeGarage = { x: 27, z: -8.5 }
export const heroStart = { x: -13, z: 21.9, yaw: Math.PI - 0.3 }
