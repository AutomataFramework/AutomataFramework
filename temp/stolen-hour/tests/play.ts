// Plays the real game with no browser: its own content files, and a detective made of code.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Inputs,
  type State,
  createSimulationHost,
  engineFor,
  gameFromPlan,
  hashState,
  loadGame,
  newState,
  position2D,
  simulationOf,
  step,
} from '@automataframework/core'
import { type PathsFile, createPathMap } from '@automataframework/extensions/paths'
import { extensions, stolenHour } from '../src/game.ts'
import { type CaseFile, type Play, detective } from '../src/things.ts'
import { cell, spots, streets } from '../src/town.ts'

const read = (path: string) => readFileSync(join(import.meta.dirname, '../public', path), 'utf8')
const still: Inputs = [{ down: [], sticks: {} }]

const worlds: ReturnType<typeof createSimulationHost>[] = []
export function goHome() {
  for (const host of worlds.splice(0)) simulationOf(host)?.destroy()
}

/** A game to play or to load a save into. */
export async function openTown(seed = 5) {
  const { plan } = await engineFor(stolenHour).build({
    content: null,
    read: async (path) => new TextEncoder().encode(read(path)),
  })
  const host = createSimulationHost()
  worlds.push(host)
  host.plan = plan
  const loaded = await loadGame(async (path) => read(path), host, { kinds: Object.fromEntries(plan.kinds), extensions })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems, null, 1))
  const game = gameFromPlan(stolenHour, plan)
  return new Table(game, host, newState(game, { players: 1, seed }, host) as State<CaseFile>)
}

type GameOf = Parameters<typeof step>[0]
const route = createPathMap(JSON.parse(read('content/streets.json')) as PathsFile)
const columns = streets[0]!.length

export class Table {
  readonly game: GameOf
  readonly host: ReturnType<typeof createSimulationHost>
  state: State<CaseFile>
  constructor(game: unknown, host: ReturnType<typeof createSimulationHost>, state: State<CaseFile>) {
    this.game = game as GameOf
    this.host = host
    this.state = state
  }
  get simulation() {
    return simulationOf(this.host) as Play
  }
  get case() {
    return this.simulation.game
  }
  get at() {
    const [one] = this.simulation.query(detective, position2D)
    return one!.get(position2D)!
  }
  get hash() {
    return hashState(this.simulation)
  }
  run(ticks: number, inputs: Inputs = still) {
    for (let tick = 0; tick < ticks && !this.state.outcome; tick += 1)
      this.state = step(this.game as never, this.state as never, inputs) as State<CaseFile>
    return this
  }
  /** Runs until something is so, or fails after a time. */
  until(what: string, test: () => boolean, most = 4000) {
    for (let tick = 0; tick < most; tick += 1) {
      if (test()) return this
      if (this.state.outcome) break
      this.run(1)
    }
    throw Error(
      `Never came to: ${what}. ${JSON.stringify({ at: this.at, talk: this.case.talks.open, outcome: this.state.outcome })}`,
    )
  }
  press(action: string) {
    return this.run(1, [{ down: [action], sticks: {} }]).run(1)
  }
  ask(name: string, params?: NonNullable<Inputs[number]['commands']>[number]['params']) {
    return this.run(1, [{ down: [], sticks: {}, commands: [{ name, ...(params && { params }) }] }])
  }
  get line() {
    return this.case.talks.open[0]
  }
  /** Reads a talk to its end, picking the answers with these words on the way. */
  hear(...answers: string[]) {
    for (let turns = 0; this.line && turns < 40; turns += 1) {
      const { choices } = this.line
      if (!choices) this.ask('talk.next')
      else {
        const pick = answers.shift()
        const index = choices.findIndex(({ words }) => words === pick)
        if (index < 0 || !choices[index]!.open) throw Error(`Cannot answer "${pick}" to ${JSON.stringify(this.line)}`)
        this.ask('talk.choose', { index })
      }
    }
    if (answers.length) throw Error(`Never asked: ${answers.join(', ')}`)
    return this
  }
  /** Walks the streets to a named place, or to a cell. */
  walk(to: string | readonly [number, number], near = 5) {
    const goal = typeof to === 'string' ? spots[to]! : to
    const target = () => goal[1] * columns + goal[0]
    for (let ticks = 0; ticks < 3000; ticks += 1) {
      const { x, y } = this.at
      const here = Math.floor(y / cell) * columns + Math.floor(x / cell)
      const places = route.route({ version: 0, closed: {} }, here, target())?.places
      if (!places) throw Error(`No way to ${String(to)} from ${x}, ${y}`)
      const next = route.positions2D[places[1] ?? places[0]!]!
      const [dx, dy] = [next.x - x, next.y - y]
      const far = Math.hypot(dx, dy)
      if (places.length === 1 && far < near) return this
      this.run(1, [{ down: [], sticks: { move: [dx / Math.max(1.5, far), dy / Math.max(1.5, far)] } }])
    }
    throw Error(`Never reached ${String(to)}: ${JSON.stringify(this.at)}`)
  }
  /** Goes up to somebody who may be on the move, and talks. */
  meet(name: string, ...answers: string[]) {
    for (let tries = 0; tries < 400 && !this.line; tries += 1) {
      const { x, y } = this.case.people[name]!.position2D
      const { x: px, y: py } = this.at
      if (Math.hypot(px - x, py - y) < 20) this.press('use')
      else {
        const here = [Math.floor(x / cell), Math.floor(y / cell)] as const
        this.walkSome(here, 12)
      }
    }
    if (this.line?.card.split('-')[0] !== name) throw Error(`Met ${this.line?.card} and not ${name}`)
    return this.hear(...answers)
  }
  private walkSome(goal: readonly [number, number], steps: number) {
    for (let ticks = 0; ticks < steps; ticks += 1) {
      const { x, y } = this.at
      const here = Math.floor(y / cell) * columns + Math.floor(x / cell)
      const places = route.route({ version: 0, closed: {} }, here, goal[1] * columns + goal[0])?.places ?? []
      const next = route.positions2D[places[1] ?? here]!
      const far = Math.hypot(next.x - x, next.y - y)
      this.run(1, [
        { down: [], sticks: { move: [(next.x - x) / Math.max(1.5, far), (next.y - y) / Math.max(1.5, far)] } },
      ])
    }
  }
  /** Walks to a spot and looks at a thing there. */
  look(at: string | readonly [number, number], card: string, ...answers: string[]) {
    this.walk(at).press('use')
    if (this.line?.card !== card) throw Error(`Found ${this.line?.card} and not ${card}`)
    return this.hear(...answers)
  }
}
