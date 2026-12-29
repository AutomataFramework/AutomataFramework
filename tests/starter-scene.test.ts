import { copyScreens } from '../packages/create-automata/src/lib/shared.ts'
// Spec A, section 3.10: editing the coin's place in the starter's scene file moves the live coin, and the same play
// with the same edit ends in the same state.
import { playZones } from './lib/gameplay.ts'
import { afterAll, expect, test } from 'bun:test'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Inputs,
  type Module,
  type Simulation,
  type SimulationHost,
  createSimulation,
  createRuleManager,
  createRuleMemory,
  gameTick,
  createSimulationHost,
  defineGame,
  drawFrame,
  engineFor,
  findSubject,
  gameFromPlan,
  hashState,
  loadGame,
  newState,
  openRenderer,
  placeSubject,
  contentSet,
  replaceContent,
  runReload,
  simulationOf,
  step,
  swapContent,
  takeReloaded,
} from '@automataframework/core'
import { lightModule2D } from '@automataframework/2d/light'
import { render } from '@automataframework/3d'
import { clips, giveFigures, loadFigures } from '@automataframework/3d/scene'

// A starter's own tsconfig.json hides the repo's paths to the packages, so a copy without it is what plays here.
const cache = join(import.meta.dir, '../node_modules/.cache')
mkdirSync(cache, { recursive: true })
const copies = mkdtempSync(join(cache, 'starter-scene-'))
for (const template of ['template', 'template-3d']) {
  cpSync(join(import.meta.dir, '../packages/create-automata', template, 'src'), join(copies, template), {
    recursive: true,
  })
  const folder = join(copies, template)
  cpSync(join(import.meta.dir, '../packages/create-automata', template, 'public'), join(folder, 'public'), {
    recursive: true,
  })
  copyScreens(folder)
}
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
const { styleButton }: typeof import('../packages/create-automata/template-3d/src/look.ts') = await import(
  join(copies, 'template-3d/look.ts')
)

type Edit = (text: string) => string
const same: Edit = (text) => text

const base3D = join(import.meta.dir, '../packages/base-figures')
/** Reads a starter's own files, with one of them edited. The base figure is copied in when a 3D game is installed. */
function reader(template: string, file = '', edit = same) {
  const folder = join(copies, template, 'public')
  return async (path: string) => {
    const source = path.startsWith('base-figures/')
      ? join(base3D, path.slice('base-figures/'.length))
      : join(folder, path)
    if (path.endsWith('.glb')) return new Uint8Array(readFileSync(source))
    const text = readFileSync(source, 'utf8').replace('__ID__', 'starter').replace('__TITLE__', 'Starter')
    return new TextEncoder().encode(path === file ? edit(text) : text)
  }
}
const open = (file?: string, edit?: Edit) => engineFor(flat).build({ read: reader('template', file, edit) })

const right: Inputs = [{ down: [], sticks: { move: [1, 0] } }]
const walk = (simulation: Simulation, ticks: number) => {
  for (let tick = 0; tick < ticks; tick++) step(simulation, right)
}

async function walkHashes(extra: Module[]) {
  const game = { ...flat, modules: [...flat.modules!, ...extra] }
  const { plan, content } = await engineFor(game).build({ read: reader('template') })
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const hashes = [hashState(simulation)]
  for (let tick = 0; tick < 90; tick++) {
    step(simulation, right)
    hashes.push(hashState(simulation))
  }
  expect(simulation.shared(flatYard).get().reached).toBe(1)
  return hashes
}

test('adding 2D lighting preserves every hash of the starter walk', async () => {
  expect(await walkHashes([lightModule2D()])).toEqual(await walkHashes([]))
})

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
  const before = structuredClone(simulation.shared(flatYard).get())
  const ids = swapContent(simulation, edited)
  const after = structuredClone(simulation.shared(flatYard).get())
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
  expect(simulation.shared(flatYard).get().reached).toBe(1)
  swapContent(simulation, edited)
  expect(simulation.shared(flatYard).get()).toMatchObject({ coin: { x: 100, y: 100 }, reached: 1 })
})

test('an edit of another file leaves the player where they stand', async () => {
  const { plan, content } = await open()
  const { content: edited } = await open('config/controls.json', renameAction)
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  walk(simulation, 30)
  expect(swapContent(simulation, edited)).toEqual(['controls'])
  expect(simulation.shared(flatYard).get().player.x).toBe(110)
})

/** The 3D starter as the shell plays it, without a screen. */
async function openDeep(host: SimulationHost) {
  const { plan } = await engineFor(deep).build({ content: null })
  host.plan = plan
  const read = reader('template-3d')
  const text = async (path: string) => new TextDecoder().decode(await read(path))
  const loaded = await loadGame(text, host, { kinds: Object.fromEntries(plan.kinds) })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  const figures = await loadFigures(loaded.value.manifest, read)
  if (!figures.ok) throw Error(JSON.stringify(figures.problems))
  giveFigures(figures.value, host)
  const game = gameFromPlan(deep, plan)
  return { game, text, state: newState(game, { players: 1, seed: 1 }, host) }
}

test('the 3D starter blends by distance travelled and returns to rest at a wall', async () => {
  using host = createSimulationHost()
  const { game, state } = await openDeep(host)
  const actor = host.world.queryFirst(clips)!
  function moveRight(amount: number) {
    step(game, state, [{ down: [], sticks: { move: [amount, 0] } }])
    return actor.get(clips)!.layers[0]?.samples?.map((sample) => sample.weight)
  }
  expect(moveRight(0.5)).toEqual([1, 0])
  const blend = moveRight(0.8)!
  expect(blend[0]).toBeGreaterThan(0)
  expect(blend[1]).toBeGreaterThan(0)
  expect(moveRight(1)![1]).toBeCloseTo(1)
  for (let tick = 0; tick < 70; tick++) moveRight(1)
  expect(simulationOf(host)!.shared(deepYard).get().player.position3D.x).toBe(4)
  expect(actor.get(clips)!.layers).toEqual([])
})

test("a saved edit of the 3D starter's scene file moves the live coin, as the shell hands it over", async () => {
  using host = createSimulationHost()
  const { game, text, state } = await openDeep(host)
  step(game, state, right)
  const simulation = simulationOf(host)!
  expect(findSubject(simulation, 'yard.coin')?.place).toEqual({ x: 0.33, y: 0, z: -2.08 })

  const edited = move({ x: 0.33, y: 0, z: -2.08 }, { x: 2, y: 0, z: -1 })(await text('content/yard.json'))
  expect(replaceContent('yard', edited, host).ok).toBe(true)
  runReload(game, state, takeReloaded(host))
  expect(simulation.shared(deepYard).get()).toMatchObject({
    player: { position3D: { x: -1, y: 0, z: 2.17 } },
    coin: { position3D: { x: 2, y: 0, z: -1 } },
  })
})

async function playDeep(...down: string[]) {
  using host = createSimulationHost()
  const { game, state } = await openDeep(host)
  for (let tick = 0; tick < 6; tick++) step(game, state, [{ down: tick % 2 ? down : [], sticks: { move: [1, 0] } }])
  return { yard: structuredClone(simulationOf(host)!.shared(deepYard).get()), game: JSON.stringify(state.game) }
}

test('the Style button of the 3D starter does nothing to a game that plays without a screen', async () => {
  expect(await playDeep('switch-look')).toEqual(await playDeep())
})

/** Stands in for the screen of module3D, which needs a GPU. */
function screen(name: string): Module {
  let look = name
  const looks = { current: () => look, choose: (next: string) => void (look = next) }
  return {
    name: 'screen',
    build: (engine) => void engine.shared(render),
    openRenderer: async (renderer) => void Object.assign(renderer.shared(render), { looks }),
  }
}

async function openScreen(name: string) {
  const source = defineGame({ modules: [screen(name), styleButton] })
  const { plan, content } = await engineFor(source).build({ content: null })
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  return {
    look: () => renderer.shared(render).hudValues!(),
    press() {
      for (const down of [['switch-look'], []]) step(simulation, [{ down, sticks: {} }])
      drawFrame(simulation, renderer)
    },
    close() {
      simulation.destroy()
      plan.destroy()
    },
  }
}

test('each screen of the 3D starter names and switches its own look', async () => {
  const plain = await openScreen('plain')
  const vintage = await openScreen('vintage')
  try {
    expect([plain.look(), vintage.look()]).toEqual([{ look: 'plain' }, { look: 'vintage' }])
    vintage.press()
    expect([plain.look(), vintage.look()]).toEqual([{ look: 'plain' }, { look: 'modern' }])
    vintage.press()
    plain.press()
    expect([plain.look(), vintage.look()]).toEqual([{ look: 'modern' }, { look: 'vintage' }])
  } finally {
    plain.close()
    vintage.close()
  }
})

test('both starter players keep their path and store notices when placed by name', async () => {
  using flatHost = createSimulationHost()
  const { plan } = await open()
  flatHost.plan = plan
  const read = reader('template')
  const loaded = await loadGame(async (path) => new TextDecoder().decode(await read(path)), flatHost, {
    kinds: Object.fromEntries(plan.kinds),
  })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  const game = gameFromPlan(flat, plan)
  const state = newState(game, { players: 1, seed: 1 }, flatHost)
  const first = simulationOf(flatHost)!
  const store = first.shared(flatYard)
  const player = store.get().player
  expect(findSubject(first, 'player')).toMatchObject({ key: 'yard.player', place: { x: player.x, y: player.y } })
  const seen: number[] = []
  store.listen((value) => seen.push(value.player.x))
  placeSubject(first, 'player', { x: 2, y: player.y })
  expect(store.get().player.x).toBe(2)
  expect(seen).toEqual([])
  drawFrame(game, state)
  expect(seen).toEqual([2])
  using copy = createSimulation(plan, contentSet(flatHost), { players: 1, seed: 1 })
  copy.shared(flatYard).setKey('player.x', 2)
  expect(hashState(state)).toBe(hashState(copy.state))

  using host = createSimulationHost()
  const run = await openDeep(host)
  const second = simulationOf(host)!
  const area = second.shared(deepYard)
  const position3D = area.get().player.position3D
  for (const view of [first, second]) {
    const manager = createRuleManager()
    expect(
      manager.test(
        createRuleMemory(),
        [{ id: 'here', type: 'near', who: 'player', target: 'yard.player', within: 0 }],
        { view, tick: gameTick(view) },
      ),
    ).toBe(true)
  }
  expect(findSubject(second, 'player')).toMatchObject({ key: 'yard.player', place: position3D })
  area.listen((value) => seen.push(value.player.position3D.x))
  placeSubject(second, 'player', { ...position3D, x: 4 })
  expect(area.get().player.position3D.x).toBe(4)
  expect(seen).toEqual([2])
  drawFrame(run.game, run.state)
  expect(seen).toEqual([2, 4])
  using other = createSimulationHost()
  const twin = await openDeep(other)
  simulationOf(other)!.shared(deepYard).setKey('player.position3D.x', 4)
  expect(hashState(run.state)).toBe(hashState(twin.state))
})

for (const deepScene of [false, true]) {
  const dimension = deepScene ? '3D' : '2D'
  test(dimension + ' starter only starts sequences for the player entering and using the right zone', () =>
    playZones(deepScene, deepScene ? deepYard : flatYard),
  )
  test(dimension + ' entity player enters once alongside a guard and restores a held interaction', () =>
    playZones(deepScene),
  )
}
