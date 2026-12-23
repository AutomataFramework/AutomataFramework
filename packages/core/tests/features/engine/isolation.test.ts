import { expect, test } from 'bun:test'
import {
  type Game,
  type Start,
  type World,
  createEngine,
  createSimulation,
  newState,
  relation,
  restoreState,
  serialize,
  step,
  trait,
} from '../../../src/index.ts'

test('two games on one page can update and restore different traits with the same name', async () => {
  const score = trait('value', { points: 0 })
  const health = trait('value', { hearts: 3 })
  const team = relation('owns')
  const inventory = relation('owns', { exclusive: true })
  const [first, second] = await Promise.all([
    createEngine()
      .traits(score, team)
      .systems({
        onTick: [
          (simulation) => {
            simulation.query(score).updateEach(([value]) => {
              value.points += 2
            })
          },
        ],
      })
      .build(),
    createEngine()
      .traits(health, inventory)
      .systems({
        onTick: [
          (simulation) => {
            simulation.query(health).updateEach(([value]) => {
              value.hearts--
            })
          },
        ],
      })
      .build(),
  ])
  const start = { players: 1, seed: 42 }
  using left = createSimulation(first.plan, first.content, start)
  using right = createSimulation(second.plan, second.content, start)
  left.spawn(score).add(team(left.spawn()))
  right.spawn(health).add(inventory(right.spawn()))
  step(left, [])
  const saved = serialize(left)
  step(right, [])
  step(left, [])
  expect(left.query(score)[0]!.get(score)).toEqual({ points: 4 })
  expect(right.query(health)[0]!.get(health)).toEqual({ hearts: 2 })
  expect(left.query(health)).toHaveLength(0)
  expect(right.query(score)).toHaveLength(0)
  expect(restoreState(saved, left).ok).toBe(true)
  expect(serialize(left).entities).toEqual([{ owns: [1], value: { points: 2 } }, {}])
  expect(serialize(right).entities).toEqual([{ owns: [1], value: { hearts: 2 } }, {}])
  left.destroy()
  step(right, [])
  expect(right.query(health)[0]!.get(health)).toEqual({ hearts: 1 })
})

const keep: Game<object>['update'] = (state) => state

test('saving names a trait the game uses but forgot to list', () => {
  const coin = trait('coin', { worth: 1 })
  const init = (_start: Start, world: World) => {
    world.spawn(coin)
    return {}
  }
  const start = { players: 1, seed: 1 }
  expect(() => serialize(newState({ init, update: keep }, start))).toThrow('uses the trait "coin" but does not list it')
  expect(serialize(newState({ traits: [coin], init, update: keep }, start)).entities).toEqual([{ coin: { worth: 1 } }])
})
