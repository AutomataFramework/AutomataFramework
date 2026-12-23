import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { createRuleManager, createRuleMemory, hitMark, takeFeedback, takeSounds } from '@automataframework/core'
import { createLife, registerLifeActions } from '../../../src/entries/life.ts'
test('a directional rule hit flashes from the attacker and a defeat sounds at the target', () => {
  const simulation = testSimulation()
  takeFeedback(simulation)
  takeSounds(simulation)
  const manager = createRuleManager()
  const life = createLife(4, { level: 'town', position2D: { x: 0, y: 0 } })
  registerLifeActions(manager, () => life)
  manager.registerTrigger('strike')
  const from2D = { x: -2, y: 1 }
  manager.addRule({
    id: 'hit',
    trigger: 'strike',
    when: [],
    // oxlint-disable-next-line no-thenable -- rule actions
    then: [{ type: 'custom', name: 'life.hurt', params: { amount: 2, from2D } }],
  })
  manager.fire(simulation, createRuleMemory(), 'strike', { tick: 0 })
  const position2D = { x: 10, y: 5 }
  hitMark(simulation, position2D, { defeat: true, sound: 'fall' })
  position2D.x = 99
  const feedback = takeFeedback(simulation)
  expect(feedback).toContainEqual({ type: 'flash', strength: 0.5, from2D })
  expect(feedback).toContainEqual({ type: 'hit', defeat: true, position2D: { x: 10, y: 5 } })
  expect(takeSounds(simulation)).toEqual([{ id: 'fall', options: { position2D: { x: 10, y: 5 } } }])
})
