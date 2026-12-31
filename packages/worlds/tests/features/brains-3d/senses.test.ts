import { expect, test } from 'bun:test'
import {
  contentValue,
  createRuleManager,
  createRuleMemory,
  flagOf,
  newState,
  recordPlay,
  replayPlay,
  type GameDefinition,
  isDown,
} from '@automataframework/core'
import { brainKind, createBrainRunner, type BrainState } from '@automataframework/extensions/brains'
import { addBody3D, worldQuery3D, type BodyDescription3D } from '@automataframework/physics'
import { sees, hears, senseFacts } from '../../../src/index.ts'
import { setPortal } from '../../../src/play.ts'
import { inHarbour, start } from '../../fixtures/harbour/game.ts'
import { resident, deliveries } from './resident.ts'

const eye3D = { x: 7.4, y: 0.6, z: -1 }
const target3D = { ...eye3D, z: 1 }
const facing3D = { x: 0, y: 0, z: 3 }
const cone = { range: 2, halfAngle: Math.PI / 4 }

const createResident = () => ({
  memory: createRuleMemory(),
  own: { stack: [], path: [], waitUntil: 0 } as BrainState,
  action: '',
})

test('PHY-54 the gate blocks sight and halves hearing range', () =>
  inHarbour((game, own) => {
    const { blockers } = newState(game, start, own).game
    const query = worldQuery3D(own)
    expect(sees(query, eye3D, facing3D, target3D, cone)).toBe(false)
    expect(hears(query, eye3D, target3D, 2)).toBe(false)
    expect(hears(query, eye3D, target3D, 4)).toBe(true)
    setPortal(own, blockers, 'gate', false)
    expect(sees(query, eye3D, facing3D, target3D, cone)).toBe(true)
    expect(sees(query, eye3D, { x: 0, y: 1, z: 0 }, target3D, cone)).toBe(false)
    expect(sees(query, eye3D, facing3D, target3D, { ...cone, range: 1 })).toBe(false)
    expect(hears(query, eye3D, target3D, 2)).toBe(true)
    expect(hears(query, eye3D, target3D, 1)).toBe(false)
  }))

test('hearing skips both endpoint bodies but still detects the closed gate', () =>
  inHarbour((game, own) => {
    const { blockers } = newState(game, start, own).game
    const body: BodyDescription3D = { type: 'static', shapes: [{ shape: 'sphere', radius: 0.1 }] }
    addBody3D(own, 'listener', body, eye3D)
    addBody3D(own, 'source', body, target3D)
    const query = worldQuery3D(own)
    const ask = { skip: ['listener', 'source'] }
    expect(hears(query, eye3D, target3D, 2, ask)).toBe(false)
    setPortal(own, blockers, 'gate', false)
    expect(hears(query, eye3D, target3D, 2, { skip: ['listener'] })).toBe(false)
    expect(hears(query, eye3D, target3D, 2, { skip: ['source'] })).toBe(false)
    expect(hears(query, eye3D, target3D, 2, ask)).toBe(true)
  }))

test('PHY-55 sensed facts change a want and replay to the same hash', () =>
  inHarbour((base) => {
    const brain = contentValue(brainKind, {
      ...resident,
      wants: [
        { id: 'deliver', score: 0, tree: { id: 'root', type: 'action', name: 'wait' } },
        {
          id: 'greet',
          score: 0,
          adds: [
            {
              id: 'sensed',
              add: 100,
              when: ['sees', 'hears'].map((key) => ({
                id: key,
                type: 'flag',
                name: 'brain.porter.' + key,
                value: true,
              })),
            },
          ],
          tree: { id: 'root', type: 'action', name: 'wave' },
        },
      ],
    })
    type Subject = ReturnType<typeof createResident>
    const runner = createBrainRunner(createRuleManager<Subject>())
    for (const name of ['wait', 'wave'])
      runner.registerAction(name, (subject) => {
        subject.action = name
        return 'done'
      })
    const game: GameDefinition<Subject> = {
      modules: base.modules!,
      start(options, simulation) {
        base.start!(options, simulation)
        return createResident()
      },
      update(_things, simulation) {
        const subject = simulation.state.game
        const query = worldQuery3D(simulation)
        const target = isDown(simulation, 'near') ? { ...eye3D, z: -0.5 } : target3D
        senseFacts(subject.memory, brain.id, sees(query, eye3D, facing3D, target, cone), hears(query, eye3D, target, 2))
        runner.update(simulation.state, subject.own, brain, subject.memory, subject, false)
      },
    }
    const recording = recordPlay(game, start)
    for (const near of [false, true, false]) {
      const { action, memory } = recording.push([{ down: near ? ['near'] : [], sticks: {} }]).game
      expect(action).toBe(near ? 'wave' : 'wait')
      for (const key of ['sees', 'hears']) expect(flagOf(memory, 'brain.porter.' + key)).toBe(near)
    }
    const play = recording.finish()
    expect(replayPlay(game, play).hash).toBe(play.end.hash)
  }))
test('PHY-56 the kinematic porter repeats both routes', async () => {
  const expected = [
    ['quay', 'bypass', 'yard'],
    ['quay', 'gate', 'yard'],
  ]
  expect(await deliveries()).toEqual(expected)
  expect(await deliveries()).toEqual(expected)
})
