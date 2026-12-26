import assert from 'node:assert/strict'
import {
  assetDigest,
  createEngine,
  createSimulation,
  createTimeTravel,
  effectorForces,
  hashState,
  step,
  syncPortSuite,
  takeFeedback,
  type Sha256,
} from '@automataframework/core'
import { module2D } from '@automataframework/2d'
import survival, { score, scoreFeel, runScore } from 'external-extension'
import { scoreArchive } from 'external-extension/sync'

await syncPortSuite(scoreArchive())
const archive = scoreArchive()
const writer = archive()
const bytes = new TextEncoder().encode('3')
const hash = assetDigest(bytes) as Sha256
await writer.writeBlob(hash, bytes)
await writer.close()
const reader = archive()
const field = {
  id: 'updraft',
  enabled: true,
  effect: 'score.lift',
  strength: 2,
  affects: ['bodies'],
  shape: { circle: 10 },
}
const scene = {
  format: 1,
  id: 'yard',
  kind: 'scene2D',
  objects: [{ id: 'wind', position2D: { x: 0, y: 0 }, components: { effector2D: field } }],
}
const manifest = {
  format: 1,
  id: 'survival',
  name: 'Survival',
  size: [32, 32],
  languages: ['en'],
  start: 'play',
  assets: [],
  content: [{ id: 'yard', kind: 'scene2D', path: 'yard.json' }],
}
let limit = 0
const { plan, content } = await createEngine()
  .add(survival, scoreFeel, module2D({ scene: 'yard' }), {
    name: 'challenge',
    needs: ['score'],
    async load({ assets }) {
      limit = await assets.ready(assets.load<number>('limit.score'))
    },
    build(engine) {
      engine.systems({
        onTick: [
          (simulation) => {
            const store = simulation.shared(runScore)
            const player = store.get().player
            const force = effectorForces(simulation, '2D', 'bodies')!(player, { x: 0, y: 0 })
            store.setKey('player', { ...player, y: Math.max(-limit, player.y + force.y) })
          },
        ],
      })
    },
  })
  .build({
    async read(path) {
      if (path === 'limit.score') return reader.readBlob(hash)
      return new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : scene))
    },
  })
await reader.close()
assert.equal(limit, 3)
function play() {
  using simulation = createSimulation(plan, content, { players: 1, seed: 17 })
  for (let tick = 0; tick < 4; tick++) step(simulation, [])
  assert.deepEqual(simulation.shared(runScore).get().player, { x: 2, y: -3 })
  assert.ok(takeFeedback(simulation).some((item) => item.type === 'flash' && item.strength === 0.25))
  return { ...simulation.shared(score), hash: hashState(simulation) }
}
const first = play()
function inspect() {
  using travel = createTimeTravel(plan, content, {
    format: 1,
    id: 'four-steps',
    game: plan.id,
    build: '',
    seed: 17,
    players: 1,
    runs: [[4, []]],
    end: { tick: 4, hash: first.hash },
  })
  travel.seek(travel.last)
  return travel.snapshot().hash
}
console.log(JSON.stringify([first, play(), inspect()]))
plan.destroy()
