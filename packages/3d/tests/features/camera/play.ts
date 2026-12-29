import assert from 'node:assert/strict'
import {
  createFeel,
  createRollbackSession,
  createSimulationHost,
  defineGame,
  drawFrame,
  Events,
  gameFromPlan,
  gameTick,
  hashState,
  loadGame,
  openRenderer,
  recordPlay,
  replayPlay,
  restoreState,
  serialize,
  shared,
  simulationOf,
  step,
  type Renderer,
  type WorldQuery3D,
} from '@automataframework/core'
import { module3D, plainLook, render } from '../../../src/index.ts'
import { cameraRig3D, camerasKind, path3D, useCamera3D } from '../../../src/scene.ts'
import { drawnShotFor } from '../../../src/cameras/shake.ts'
import { commands3D } from '../../../src/draw/commands.ts'

export const point = (x: number, y = 0, z = 0) => ({ x, y, z })
export const mark = (x: number, z = 4) => ({ position3D: point(x, 0, z), target3D: point(x) })
export const actor = shared('actor', { position3D: point(0) })
export const start = { players: 2, seed: 17 }
export const idle = () => ({ down: [], sticks: {} })
const hit = { down: ['hit'], sticks: {} }

export async function host(settings: object) {
  const files = [
    { format: 3, kind: 'cameras3D', id: 'view', mode: 'fixed', fixed: mark(0), ...settings },
    {
      format: 1,
      kind: 'path3D',
      id: 'track',
      curve: 'smooth',
      points: [0, 2, 7].map((x, index) => ({ id: 'p' + index, position3D: point(x, index, 4) })),
    },
  ]
  const manifest = {
    format: 1,
    id: 'play',
    name: 'Game',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    assets: [],
    content: files.map(({ id, kind }) => ({ id, kind, path: id + '.json' })),
  }
  const own = createSimulationHost()
  const result = await loadGame(
    async (path) =>
      JSON.stringify(path === 'automata.json' ? manifest : files.find((file) => file.id + '.json' === path)),
    own,
    { kinds: { cameras3D: camerasKind, path3D } },
  )
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  return own
}

export function game(query: WorldQuery3D | null = null) {
  const drawing = module3D({ looks: [plainLook()], cameraQuery3D: () => query })
  drawing.openRenderer = async (renderer) => {
    Object.assign(renderer.shared(render), { begin() {}, prepareLights() {}, present() {} })
  }
  return gameFromPlan(
    defineGame({
      shared: [actor],
      modules: [
        drawing,
        createFeel({
          format: 1,
          kind: 'feel',
          id: 'feel',
          entries: [{ id: 'hit', event: 'hit', camera: { trauma: 0.8 } }],
        }),
      ],
      systems: {
        onTick: [
          (simulation) => {
            if (gameTick(simulation) === 2 && simulation.input.isDown('hit', 1)) {
              simulation.trigger(Events.hit)
              useCamera3D(simulation, { shot: mark(4), priority: 3, blendTicks: 8, ease: 'straight' })
            }
            cameraRig3D(simulation, 'view')
          },
        ],
      },
    }),
  )
}

export function picture(renderer: Renderer) {
  return renderer.shared(commands3D)
}
export async function play() {
  using own = await host({ mode: 'orbit', body: 'OrbitFollowBody', aim: 'HardLookAtAim' })
  const live = game()
  const recording = recordPlay(live, start, undefined, own)
  const simulation = simulationOf(own)!
  using renderer = await openRenderer(simulation.plan, { parent: {} as HTMLElement })
  const poses = []
  let saved
  for (let tick = 0; tick < 10; tick++) {
    const state = recording.push([idle(), tick >= 2 ? hit : idle()])
    const before = hashState(state)
    drawFrame(simulation, renderer, 0, 0.5)
    assert.equal(hashState(state), before)
    const { shot: source, rig } = picture(renderer)
    const shot = drawnShotFor(renderer, source, [320, 180], { card: false, photo: false })
    assert.ok(rig)
    if (tick === 4) {
      saved = structuredClone(serialize(state))
      assert.notDeepEqual(shot.position3D, rig.saved.position3D)
    }
    poses.push(shot)
  }
  const file = recording.finish()
  const replay = replayPlay(live, file, own)
  assert.ok(replay.same)
  assert.ok(saved)
  const restored = restoreState(saved, own)
  assert.ok(restored.ok)
  for (let tick = 5; tick < 10; tick++) step(live, restored.state, [idle(), hit])
  const loaded = hashState(restored.state)
  const session = createRollbackSession(live, start, { place: 0, context: own })
  session.catchUp(10, idle)
  assert.equal(session.state.tick, 10)
  assert.notEqual(hashState(session.state), file.end.hash)
  session.receive({ type: 'inputs', place: 1, from: 2, at: 0, list: Array.from({ length: 8 }, () => hit) })
  session.advance()
  assert.equal(session.rollbacks, 1)
  const rollback = hashState(session.state)
  assert.equal(rollback, file.end.hash)
  assert.equal(loaded, file.end.hash)
  return { hash: file.end.hash, replay: replay.hash, loaded, rollback, poses }
}
if (import.meta.main) console.log(JSON.stringify(await play()))
