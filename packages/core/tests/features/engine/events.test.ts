import { expect, test } from 'bun:test'
import {
  type Engine,
  type Entity,
  type Impact,
  type Observer,
  type Simulation,
  type RulesFile,
  Events,
  createEngine,
  createRollbackSession,
  createRuleManager,
  createRuleMemory,
  createSimulation,
  defineGame,
  engineFor,
  entitiesOf,
  event,
  gameFromPlan,
  hashState,
  itemCountOf,
  lose,
  observe,
  position2D,
  restoreState,
  serialize,
  shared,
  step,
  trait,
  win,
} from '../../../src/index.ts'

const start = { players: 1, seed: 5 }
const slam = event<Impact>('door-slam')

async function running(...observers: Observer<unknown>[]) {
  const { plan, content } = await createEngine()
    .traits(coin)
    .observers(...observers)
    .build()
  return createSimulation(plan, content, start)
}
const coin = trait('coin', { worth: 1 })

test('observers run inside trigger, the game first and then its modules in order, and see the payload and the target', async () => {
  const heard: unknown[] = []
  const hears = (name: string) =>
    observe(slam, (simulation, impact, target) => {
      heard.push([name, impact.strength, target?.get(coin)?.worth, simulation.state.tick])
    })
  const module = (name: string, ...needs: string[]) => ({
    name,
    needs,
    build: (engine: Engine) => void engine.observers(hears(name)),
  })
  const game = defineGame({
    modules: [module('late', 'early'), module('early')],
    traits: [coin],
    observers: [hears('game')],
  })
  const { plan, content } = await engineFor(game).build()
  using simulation = createSimulation(plan, content, start)
  simulation.trigger(slam, { strength: 0.5 }, simulation.spawn(coin({ worth: 7 })))
  expect(heard).toEqual([
    ['game', 0.5, 7, 0],
    ['early', 0.5, 7, 0],
    ['late', 0.5, 7, 0],
  ])
})

test('events may nest sixteen deep, and one more prints the chain and leaves the simulation usable', async () => {
  const other = event<number>('echo')
  let deepest = 0
  const again = (key: typeof other, next: typeof other) =>
    observe(key, (simulation, left) => {
      deepest++
      if (left > 1) simulation.trigger(next, left - 1)
    })
  const knock = event<number>('knock')
  using simulation = await running(again(knock, other), again(other, knock))
  simulation.trigger(knock, 16)
  expect(deepest).toBe(16)
  expect(() => simulation.trigger(knock, 17)).toThrow(
    'Events trigger each other more than 16 deep: ' + 'knock > echo > '.repeat(8) + 'knock.',
  )
  deepest = 0
  simulation.trigger(knock, 16)
  expect(deepest).toBe(16)
})

test('an engine takes no observer after it is built, and two events cannot share a name', async () => {
  const engine = createEngine()
  await engine.build()
  expect(() => engine.observers(observe(slam, () => {}))).toThrow('This engine is built')
  expect(() =>
    createEngine()
      .observers(
        observe(slam, () => {}),
        observe(event('hit'), () => {}),
      )
      .build(),
  ).toThrow('hit')
})

test('an entity is announced with its traits when it is added, and once when it is gone', async () => {
  const heard: string[] = []
  using simulation = await running(
    observe(Events.entityAdded, (_, { entity }, target) => {
      expect(target).toBe(entity)
      heard.push('added ' + entity.get(coin)?.worth)
    }),
    observe(Events.entityRemoved, (active, { entity }) => {
      expect(active.entities.entities).not.toContain(entity)
      heard.push('removed ' + entity.isAlive())
    }),
  )
  const first = simulation.spawn(coin({ worth: 3 }))
  simulation.entities.spawn(coin({ worth: 4 }))
  first.destroy()
  expect(heard).toEqual(['added 3', 'added 4', 'removed false'])
})

test('an observer may spawn and destroy while entities are being destroyed', async () => {
  const left: Entity[] = []
  let made = 0
  using simulation = await running(
    observe(Events.entityRemoved, (active) => {
      left.pop()?.destroy()
      made++
      active.spawn(coin({ worth: 10 + made }), position2D({ x: made, y: 1 }))
    }),
  )
  for (let index = 0; index < 4; index++) left.push(simulation.spawn(coin))
  left.pop()!.destroy()
  const found = [...simulation.query(coin, position2D)]
  expect(found.map((entity) => entity.get(coin)!.worth)).toEqual([11, 12, 13, 14])
  expect(found.map((entity) => entity.get(position2D)!.x)).toEqual([1, 2, 3, 4])
  expect(new Set(found.map((entity) => entity.id())).size).toBe(4)
  expect(entitiesOf(simulation.entities)).toHaveLength(4)
  const saved = serialize(simulation)
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(serialize(simulation)).toEqual(saved)
})

test('winning is announced once', async () => {
  const heard: string[] = []
  using simulation = await running(observe(Events.outcomeSet, (_, { outcome }) => heard.push(outcome) as never))
  win(simulation)
  lose(simulation)
  win(simulation)
  expect(heard).toEqual(['win'])
  expect(simulation.state.outcome).toBe('win')
})

test('a load brings back what observers did and does not call them again', async () => {
  const heard: string[] = []
  using simulation = await running(
    ...Object.values(Events).map((key) => observe(key as typeof slam, () => void heard.push(key.name))),
  )
  simulation.spawn(coin)
  step(simulation, [])
  const saved = serialize(simulation)
  const hash = hashState(simulation)
  simulation.spawn(coin)
  heard.length = 0
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(heard).toEqual([])
  expect(hashState(simulation)).toBe(hash)
})

const idle = () => ({ down: [], sticks: {} })
test('a rollback calls observers only for the ticks it plays again', async () => {
  const heard: string[] = []
  const definition = defineGame<[], { hits: number }>({
    traits: [coin],
    observers: [
      observe(Events.entityAdded, () => void heard.push('added')),
      observe(Events.hit, (simulation: Simulation) => {
        heard.push('hit ' + simulation.state.tick)
        ;(simulation.game as { hits: number }).hits++
      }),
    ],
    start(_, simulation) {
      simulation.spawn(coin)
      return { hits: 0 }
    },
    systems: {
      onTick: [
        (simulation) => {
          for (const { id } of simulation.state.players)
            if (simulation.input.isDown('hit', id)) simulation.trigger(Events.hit, { player: id })
        },
      ],
    },
  })
  const { plan } = await engineFor(definition).build()
  const session = createRollbackSession(gameFromPlan(definition, plan), { players: 2, seed: 1 }, { place: 0 })
  for (let tick = 0; tick < 8; tick++) session.advance(idle)
  expect(heard).toEqual(['added'])
  const list = [{ down: ['hit'], sticks: {} }, idle()]
  session.receive({ type: 'inputs', place: 1, at: 0, from: 2, list })
  session.advance(idle)
  expect(session.rollbacks).toBe(1)
  expect(heard).toEqual(['added', 'hit 2'])
  expect((session.state.game as { hits: number }).hits).toBe(1)
})

const facts = shared('facts', createRuleMemory())
const file: RulesFile = {
  format: 2,
  id: 'doors',
  kind: 'rules',
  rules: [
    {
      id: 'slammed',
      trigger: 'door-slam',
      when: [],
      // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
      then: [{ id: 'give', type: 'addItem', name: 'dust' }],
      repeat: 'always',
    },
    // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
    { id: 'landed', trigger: 'land', when: [], then: [{ id: 'who', type: 'custom', name: 'who' }], repeat: 'always' },
  ],
}

test('the trigger names of rules become events when the engine is built', async () => {
  const players: unknown[] = []
  const rules = createRuleManager()
  expect(() => rules.addRules(file)).toThrow('Register the trigger "door-slam" first.')
  rules.registerTrigger(slam)
  expect(() => rules.registerTrigger(event('door-slam'))).toThrow('Another event is called "door-slam"')
  rules.registerAction('who', ({ player }) => void players.push(player))
  rules.addRules(file)
  const { plan, content } = await createEngine()
    .shared(facts)
    .observers(...rules.observers((simulation) => simulation.shared(facts)))
    .build()
  expect(plan.events.get('door-slam')).toBe(slam)
  expect(plan.events.get('land')).toBe(Events.land)
  using simulation = createSimulation(plan, content, start)
  simulation.trigger(slam, {})
  simulation.trigger(slam, {})
  simulation.trigger(Events.land, { player: 1 })
  simulation.trigger(Events.hit, {})
  expect(itemCountOf(simulation.shared(facts), 'dust')).toBe(2)
  expect(players).toEqual([1])
})
