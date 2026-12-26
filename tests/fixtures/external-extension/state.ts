import assert from 'node:assert/strict'
import {
  createEngine,
  createRollbackSession,
  createSimulation,
  createSimulationHost,
  defineGame,
  drawFrame,
  engineFor,
  gameFromPlan,
  openRenderer,
  presentationFlagOn,
  recordPlay,
  replayPlay,
  restoreState,
  serialize,
  simulationOf,
  step,
  type Renderer,
} from '@automataframework/core'
import survival, { runScore, showStars } from 'external-extension'

const start = { players: 1, seed: 17 }
const idle = () => ({ down: [], sticks: {} })
const parent = {} as HTMLElement
const definition = defineGame({ modules: [survival] })
const { plan, content } = await engineFor(definition).build()
using host = createSimulationHost()
using renderer = await openRenderer(plan, { parent, host })
const game = gameFromPlan(definition, plan, renderer)

async function save() {
  using simulation = createSimulation(plan, content, start)
  step(simulation, [])
  const saved = structuredClone(serialize(simulation))
  assert.deepEqual(saved.shared?.['score:run'], { points: 1, player: { x: 2, y: 4 } })
  step(simulation, [])
  assert.equal(restoreState(saved, simulation).ok, true)
  assert.equal(simulation.shared(runScore).get().points, 1)
  const disabled = await engineFor(defineGame({ modules: [] })).build()
  using other = createSimulation(disabled.plan, disabled.content, start)
  step(other, [])
  const before = JSON.stringify(serialize(other))
  assert.equal(before, '{"tick":1,"seed":17,"players":[{"id":0}],"outcome":null,"physics":null,"game":{}}')
  assert.deepEqual(restoreState(saved, other), { ok: false, missing: 'score:run' })
  assert.equal(JSON.stringify(serialize(other)), before)
  disabled.plan.destroy()

  const session = createRollbackSession(game, { ...start, players: 2 }, { place: 0, context: host })
  session.catchUp(10, idle)
  assert.equal(simulationOf(host)!.shared(runScore).get().points, 10)
  session.receive({
    type: 'inputs',
    place: 1,
    from: 2,
    at: 0,
    list: Array.from({ length: 8 }, () => ({ down: ['go'], sticks: {} })),
  })
  session.advance()
  assert.equal(session.rollbacks, 1)
  assert.equal(simulationOf(host)!.shared(runScore).get().points, 18)
}

async function flags() {
  const play = recordPlay(game, start, undefined, host)
  for (let tick = 0; tick < 8; tick++) play.push([idle()])
  const recorded = play.finish()
  for (const enabled of [true, false]) {
    host.flags = { [showStars.id]: enabled }
    const replay = replayPlay(game, recorded, host)
    assert.equal(replay.same, true)
    assert.equal(replay.hash, recorded.end.hash)
  }
  let kept: Renderer | undefined
  const guarded = await createEngine()
    .add(survival)
    .systems({
      onDraw: [
        (view) => {
          kept = view
        },
      ],
      onTick: [
        () => {
          if (kept) presentationFlagOn(kept, showStars.id)
        },
      ],
    })
    .build()
  using simulation = createSimulation(guarded.plan, guarded.content, start)
  using view = await openRenderer(guarded.plan, { parent })
  drawFrame(simulation, view)
  assert.throws(() => step(simulation, []), /score:stars/)
  guarded.plan.destroy()
  console.log(JSON.stringify(plan.presentationFlags))
}
if (process.argv[2] === 'save') await save()
else await flags()
plan.destroy()
