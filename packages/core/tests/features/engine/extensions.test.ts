import { expect, test } from 'bun:test'
import {
  createEngine,
  createRollbackSession,
  createSimulation,
  createSimulationHost,
  defineGame,
  drawFrame,
  engineFor,
  findSubject,
  gameFromPlan,
  hashState,
  openRenderer,
  placeSubject,
  presentationFlag,
  presentationFlagOn,
  recordPlay,
  replayPlay,
  restoreState,
  serialize,
  simulationOf,
  step,
  type Renderer,
  type Simulation,
} from '../../../src/index.ts'
import survival, { runScore, showStars } from '../../../../../tests/fixtures/external-extension/index.ts'

const start = { players: 1, seed: 17 }
const parent = {} as HTMLElement
const idle = () => ({ down: [], sticks: {} })

test('a saved extension subject moves, restores and refuses a game without its store before mutation', async () => {
  const { plan, content } = await createEngine().add(survival).build()
  using simulation = createSimulation(plan, content, start)
  const name = 'score:run.player'
  expect(findSubject(simulation, name)?.place).toEqual({ x: 2, y: 4 })
  placeSubject(simulation, name, { x: 7, y: 8 })
  step(simulation, [])
  const saved = structuredClone(serialize(simulation))
  expect(saved.shared?.['score:run']).toEqual({ points: 1, player: { x: 7, y: 8 } })
  step(simulation, [])
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(findSubject(simulation, name)?.place).toEqual({ x: 7, y: 8 })
  expect(simulation.shared(runScore).get().points).toBe(1)
  const plain = await createEngine().build()
  using other = createSimulation(plain.plan, plain.content, start)
  const before = JSON.stringify(serialize(other))
  expect(restoreState(saved, other)).toEqual({ ok: false, missing: 'score:run' })
  expect(JSON.stringify(serialize(other))).toBe(before)
  expect(before).not.toContain('shared')
})

test('eight corrected ticks restore the outside store and a replay keeps its hash across player choices', async () => {
  const definition = defineGame({ modules: [survival] })
  const { plan } = await engineFor(definition).build()
  using own = createSimulationHost()
  using renderer = await openRenderer(plan, { parent, host: own })
  const game = gameFromPlan(definition, plan, renderer)
  const session = createRollbackSession(game, { ...start, players: 2 }, { place: 0, context: own })
  session.catchUp(10, idle)
  session.receive({
    type: 'inputs',
    place: 1,
    from: 2,
    at: 0,
    list: Array.from({ length: 8 }, () => ({ down: ['go'], sticks: {} })),
  })
  session.advance()
  expect(session.rollbacks).toBe(1)
  expect(simulationOf(own)!.shared(runScore).get().points).toBe(18)
  own.flags = { [showStars.id]: false }
  const play = recordPlay(game, start, undefined, own)
  for (let tick = 0; tick < 8; tick++) play.push([idle()])
  const recorded = play.finish()
  own.flags = { [showStars.id]: true }
  expect(replayPlay(game, recorded, own).same).toBe(true)
})

test('prepare and draw choose the same layer without changing saved bytes, even with a retained renderer', async () => {
  const layers: string[] = []
  let retained: Renderer | undefined
  const { plan, content } = await createEngine()
    .add(survival)
    .systems({
      onPrepare: [
        (view) => {
          layers.push(presentationFlagOn(view, showStars.id) ? 'stars' : 'sky')
        },
      ],
      onDraw: [
        (renderer) => {
          retained = renderer
          layers.push(presentationFlagOn(renderer, showStars.id) ? 'stars' : 'sky')
        },
      ],
      onTick: [
        () => {
          if (retained) presentationFlagOn(retained, showStars.id)
        },
      ],
    })
    .build()
  using simulation = createSimulation(plan, content, start)
  using player = createSimulationHost()
  using renderer = await openRenderer(plan, { parent, host: player })
  const before = JSON.stringify(serialize(simulation))
  const hash = hashState(simulation)
  drawFrame(simulation, renderer)
  renderer.host!.flags = { [showStars.id]: false }
  drawFrame(simulation, renderer)
  expect(layers).toEqual(['stars', 'stars', 'sky', 'sky'])
  expect(hashState(simulation)).toBe(hash)
  expect(JSON.stringify(serialize(simulation))).toBe(before)
  expect(() => step(simulation, [])).toThrow(showStars.id)
  expect(() => presentationFlag({ ...showStars, id: 'score.stars' })).toThrow('score.stars')
})

function tickRead(simulation: Simulation) {
  // @ts-expect-error Only the presentation schedules receive a view or renderer.
  return presentationFlagOn(simulation, showStars.id)
}
test('a cast from a tick simulation cannot bypass the type guard', async () => {
  const { plan, content } = await createEngine().add(survival).build()
  using simulation = createSimulation(plan, content, start)
  expect(() => tickRead(simulation)).toThrow(showStars.id)
})
