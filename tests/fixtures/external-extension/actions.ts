import assert from 'node:assert/strict'
import { createEngine, createRuleManager, createSimulation, step } from '@automataframework/core'
import { createSequenceRunner, type SequenceData } from '@automataframework/extensions/sequences'
import { z } from 'zod'
import survival, { runScore, scoreGoal } from 'external-extension'

const rules = createRuleManager<SequenceData>()
const sequence = createSequenceRunner(rules, [
  {
    format: 3,
    kind: 'sequence',
    id: 'reward',
    steps: [{ type: 'call', id: 'bonus', name: 'score.bonus', params: { points: 5 } }],
  },
])
const { plan, content } = await createEngine().add(survival, sequence).build()
const bonus = plan.actions.get('score.bonus')!
assert.equal(bonus.label, 'Add bonus points')
for (const schema of [scoreGoal.schema, bonus.params]) {
  const field = z.toJSONSchema(schema, { io: 'input' }).properties?.points
  assert.ok(field && typeof field === 'object')
  assert.deepEqual(field['x-automata'], { label: 'Points', unit: 'count' })
  assert.equal(schema.safeParse({ points: 0 }).success, false)
}
using simulation = createSimulation(plan, content, { players: 1, seed: 17 })
rules.registerGameAction(bonus)
rules.run(
  simulation,
  { qualities: {}, items: {}, fired: {} },
  [{ type: 'custom', name: bonus.name, params: { points: 3 } }],
  { tick: 0 },
)
assert.equal(simulation.shared(runScore).get().points, 3)
sequence.start(simulation, 'reward')
step(simulation, [])
assert.equal(simulation.shared(runScore).get().points, 9)
plan.destroy()
