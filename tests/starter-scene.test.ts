// Spec A, section 3.10: editing the coin's place in the starter's scene file moves the live coin, and the same play
// with the same edit ends in the same state.
import { afterAll, expect, test } from 'bun:test'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Inputs,
  type Simulation,
  createSimulation,
  createSimulationHost,
  engineFor,
  findSubject,
  gameFromPlan,
  hashState,
  loadGame,
  newState,
  replaceContent,
  runReload,
  simulationOf,
  step,
  swapContent,
  takeReloaded,
} from '@automataframework/core'
import { giveFigures3D, loadFigures3D } from '@automataframework/3d/scene'

// A starter's own tsconfig.json hides the repo's paths to the packages, so a copy without it is what plays here.
const cache = join(import.meta.dir, '../node_modules/.cache')
mkdirSync(cache, { recursive: true })
const copies = mkdtempSync(join(cache, 'starter-scene-'))
for (const template of ['template', 'template-3d'])
  cpSync(join(import.meta.dir, '../packages/create-automata', template, 'src'), join(copies, template), {
    recursive: true,
  })
afterAll(() => rmSync(copies, { recursive: true, force: true }))
const { game: flat }: typeof import('../packages/create-automata/template/src/game.ts') = await import(
  join(copies, 'template/game.ts')
)
const { yard: flatYard }: typeof import('../packages/create-automata/template/src/things.ts') = await import(
  join(copies, 'template/things.ts')
)
const { game: deep }: typeof import('../packages/create-automata/template-3d/src/game.ts') = await import(
  join(copies, 'template-3d/game.ts')
)
const { yard: deepYard }: typeof import('../packages/create-automata/template-3d/src/things.ts') = await import(
  join(copies, 'template-3d/things.ts')
)

type Edit = (text: string) => string
const same: Edit = (text) => text

const base3D = join(import.meta.dir, '../packages/base-3d')
/** Reads a starter's own files, with one of them edited. The base figure is copied in when a 3D game is installed. */
function reader(template: string, file = '', edit = same) {
  const folder = join(import.meta.dir, '../packages/create-automata', template, 'public')
  return async (path: string) => {
    const from = existsSync(join(folder, path)) ? folder : base3D
    if (path.endsWith('.glb')) return new Uint8Array(readFileSync(join(from, path)))
    const text = readFileSync(join(from, path), 'utf8').replace('__ID__', 'starter').replace('__TITLE__', 'Starter')
    return new TextEncoder().encode(path === file ? edit(text) : text)
  }
}
const open = (file?: string, edit?: Edit) => engineFor(flat).build({ read: reader('template', file, edit) })

const right: Inputs = [{ down: [], sticks: { move: [1, 0] } }]
const walk = (simulation: Simulation, ticks: number) => {
  for (let tick = 0; tick < ticks; tick++) step(simulation, right)
}

/** Puts what a scene file has at `from` at `to`, whatever the layout of the file. */
const move =
  (from: object, to: object): Edit =>
  (text) =>
    JSON.stringify(JSON.parse(text)).replace(JSON.stringify(from), JSON.stringify(to))
const moveSecondCoin = move({ x: 260, y: 140 }, { x: 100, y: 100 })
const renameAction: Edit = (text) => text.replace('"label": "', '"label": "x')
const moveCoin = move({ x: 260, y: 20 }, { x: 200, y: 90 })

/** Walks right for 30 ticks, takes the edit between two ticks, and walks on. */
async function playWithEdit(edit: Edit) {
  const { plan, content } = await open()
  const { content: edited } = await open('content/yard.json', edit)
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  walk(simulation, 30)
  const before = structuredClone(simulation.shared(flatYard))
  const ids = swapContent(simulation, edited)
  const after = structuredClone(simulation.shared(flatYard))
  walk(simulation, 30)
  return { before, after, ids, hash: hashState(simulation.state) }
}

test("editing the coin in the 2D starter's scene file moves the live coin, and the play replays to an equal hash", async () => {
  const played = await playWithEdit(moveCoin)
  expect(played.before.coin).toEqual({ x: 260, y: 20 })
  expect(played.ids).toEqual(['yard'])
  expect(played.after.coin).toEqual({ x: 200, y: 90 })
  expect((await playWithEdit(moveCoin)).hash).toBe(played.hash)
  expect((await playWithEdit(same)).hash).not.toBe(played.hash)
})

test('after the first coin, an edit moves the coin that is in play', async () => {
  const { plan, content } = await open()
  const { content: edited } = await open('content/yard.json', moveSecondCoin)
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  walk(simulation, 80)
  expect(simulation.shared(flatYard).reached).toBe(1)
  swapContent(simulation, edited)
  expect(simulation.shared(flatYard)).toMatchObject({ coin: { x: 100, y: 100 }, reached: 1 })
})

test('an edit of another file leaves the player where they stand', async () => {
  const { plan, content } = await open()
  const { content: edited } = await open('config/controls.json', renameAction)
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  walk(simulation, 30)
  expect(swapContent(simulation, edited)).toEqual(['controls'])
  expect(simulation.shared(flatYard).player.x).toBe(110)
})

test("a saved edit of the 3D starter's scene file moves the live coin, as the shell hands it over", async () => {
  using host = createSimulationHost()
  const { plan } = await engineFor(deep).build({ content: null })
  host.plan = plan
  const read = reader('template-3d')
  const text = async (path: string) => new TextDecoder().decode(await read(path))
  const loaded = await loadGame(text, host, { kinds: Object.fromEntries(plan.kinds) })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  const figures = await loadFigures3D(loaded.value.manifest, read)
  if (!figures.ok) throw Error(JSON.stringify(figures.problems))
  giveFigures3D(figures.value, host)
  const game = gameFromPlan(deep, plan)
  const state = step(game, newState(game, { players: 1, seed: 1 }, host), right)
  const simulation = simulationOf(host)!
  expect(findSubject(simulation, 'yard.coin')?.place).toEqual({ x: 0.33, y: 0, z: -2.08 })

  const edited = move({ x: 0.33, y: 0, z: -2.08 }, { x: 2, y: 0, z: -1 })(await text('content/yard.json'))
  expect(replaceContent('yard', edited, host).ok).toBe(true)
  runReload(game, state, takeReloaded(host))
  expect(simulation.shared(deepYard)).toMatchObject({
    player: { position3D: { x: -1, y: 0, z: 2.17 } },
    coin: { position3D: { x: 2, y: 0, z: -1 } },
  })
})
