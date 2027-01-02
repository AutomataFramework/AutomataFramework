// Plays the real rules with no screen.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Inputs,
  type State,
  createSimulationHost,
  engineFor,
  gameFromPlan,
  loadGame,
  newState,
  shaderKind,
  simulationOf,
  step,
} from '@automataframework/core'
import { giveFigures, loadFigures } from '@automataframework/3d/scene'
import { cast } from '../art/cast.ts'
import { makeTown } from '../art/town.ts'
import { makeCars } from '../art/car.ts'
import { carLook, carShapes } from '../src/car-look.ts'
import { gullStreet } from '../src/game.ts'
import { eveningSky } from '../src/sky.ts'
import type { Play, Town } from '../src/things.ts'
import { readTown } from '../src/town.ts'
import type { Hands } from './bot.ts'

const folder = join(import.meta.dirname, '../public')
/** The rules only need bodies that move, so people here wear nothing the tailor has to sew first. */
function read(path: string): Buffer {
  const person = /^built\/([a-z]+)\.(json|glb)$/.exec(path)
  if (!person || !cast.includes(person[1]!)) return readFileSync(join(folder, path))
  const id = person[1]!
  if (person[2] === 'json')
    return Buffer.from(
      JSON.stringify({ format: 1, kind: 'figure3D', id: id + '-figure', model: id + '-body', surface: 'mesh' }),
    )
  const { base } = JSON.parse(readFileSync(join(folder, 'content', id + '.json'), 'utf8'))
  return readFileSync(new URL(import.meta.resolve(`@automataframework/base-figures/models/${base}.glb`)))
}
// The page takes a look with its own passes, but the loader for tests wants only its name.
const readText = (path: string) => {
  const text = read(path).toString()
  return path === 'automata.json' ? JSON.stringify({ ...JSON.parse(text), look3D: 'modern' }) : text
}
const plain = (bytes: Uint8Array) => new Uint8Array(bytes).buffer
const town = readTown(plain(makeTown().bytes))
const cars = carShapes(plain(makeCars()['cars.bin']))
const shaders = [eveningSky, carLook(cars)]
const worlds: ReturnType<typeof createSimulationHost>[] = []
export function goHome() {
  for (const host of worlds.splice(0)) simulationOf(host)?.destroy()
}
export type Table = {
  state: State<Town>
  readonly game: Town
  simulation: Play
  play(ticks: number, hands: (game: Town) => Hands): void
}
export async function enter(seed = 4): Promise<Table> {
  const definition = gullStreet(town, cars, shaders)
  const { plan } = await engineFor(definition).build({
    content: null,
    read: async (path) => new Uint8Array(read(path)),
  })
  const host = createSimulationHost()
  worlds.push(host)
  host.plan = plan
  const loaded = await loadGame(async (path) => readText(path), host, {
    kinds: { ...Object.fromEntries(plan.kinds), shader: shaderKind(shaders.map(({ name }) => name)) },
  })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems, null, 1))
  const figures = await loadFigures(loaded.value.manifest, async (path) => new Uint8Array(read(path)))
  if (!figures.ok) throw Error(JSON.stringify(figures.problems))
  giveFigures(figures.value, host)
  const game = gameFromPlan(definition, plan)
  const table: Table = {
    state: newState(game, { players: 1, seed }, host) as State<Town>,
    simulation: simulationOf(host) as Play,
    get game() {
      return table.simulation.game
    },
    play(ticks, hands) {
      for (let tick = 0; tick < ticks && !table.state.outcome; tick += 1) {
        const { stick, down } = hands(table.game)
        const inputs: Inputs = [{ down, sticks: { move: stick } }]
        table.state = step(game, table.state, inputs) as State<Town>
      }
    },
  }
  return table
}
