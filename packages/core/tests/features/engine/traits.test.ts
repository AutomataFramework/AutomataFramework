import { expect, test } from 'bun:test'
import {
  type NamedTrait,
  type Simulation,
  createEngine,
  createSimulation,
  defineGame,
  engineFor,
  newState,
  observe,
  Events,
  position2D,
  relation,
  restoreState,
  serialize,
  step,
  trait,
} from '../../../src/index.ts'

const start = { players: 1, seed: 5 }
const colour = trait('colour', { name: 'red' })
const body = trait('body', { mass: 2 }, { requires: [position2D] })
const health = trait('health', { points: 3 }, { requires: [colour, body] })
const childOf = relation('childOf')

async function running(traits: readonly NamedTrait[], tick: (simulation: Simulation) => void = () => {}) {
  const { plan, content } = await engineFor(defineGame({ traits, systems: { onTick: [tick] } })).build()
  return createSimulation(plan, content, start)
}
// Koota counts these as used when they are registered, so an unknown one must not hide among them.
const unused = Array.from({ length: 15 }, (_, index) => trait('unused' + index, { value: 0 }))

test('the engine lists its own traits, and a trait and a relation cannot share a name', async () => {
  const { plan } = await createEngine().traits(position2D, colour).build()
  expect([...plan.traits.keys()]).toEqual([
    'position2D',
    'subjectName',
    'inScene',
    'runningScene',
    'playingClip2D',
    'animationPlayback',
    'colour',
  ])
  await expect(createEngine().traits(trait('owns'), relation('owns')).build()).rejects.toThrow('Duplicate trait "owns"')
})

test('spawn refuses a trait or a relation that is not listed and says where to add it', async () => {
  using simulation = await running([colour])
  expect(() => simulation.spawn(colour, body)).toThrow('Add `body` to `traits` in `defineGame`.')
  expect(() => simulation.spawn(childOf(simulation.spawn()))).toThrow('Add `childOf` to `traits` in `defineGame`.')
  expect(() => simulation.spawn(trait('colour', { name: '' }))).toThrow('Add `colour`')
})

test.each([
  ['trait', 'enemy', (simulation: Simulation) => simulation.spawn(colour).add(trait('enemy', { hp: 1 }))],
  [
    'relation',
    'childOf',
    (simulation: Simulation) => simulation.spawn(colour).add(childOf(simulation.spawn(position2D))),
  ],
] as const)('an unlisted %s throws in the tick it is first used', async (_, name, use) => {
  using simulation = await running([colour, ...unused], (active) => {
    if (active.state.tick === 3) use(active)
  })
  for (let tick = 0; tick < 3; tick++) step(simulation, [])
  expect(() => step(simulation, [])).toThrow(`Add \`${name}\` to \`traits\` in \`defineGame\`.`)
})

const otherColour = trait('colour', { shade: 7 })
const otherChildOf = relation('childOf')
test.each([
  ['colour', (simulation: Simulation) => simulation.query(colour)[0]!.add(otherColour({ shade: 9 }))],
  ['childOf', (simulation: Simulation) => simulation.query(colour)[0]!.add(otherChildOf(simulation.spawn()))],
] as const)('another %s with a listed name throws once an entity holds it, so no save drops it', async (name, use) => {
  let used = false
  using simulation = await running([colour, childOf, ...unused], (active) => {
    active.query(otherColour)
    active.query(otherChildOf('*'))
    if (used) use(active)
  })
  simulation.spawn(colour)
  step(simulation, [])
  expect(serialize(simulation).entities).toEqual([{ colour: { name: 'red' } }])
  used = true
  expect(() => step(simulation, [])).toThrow(`Add \`${name}\` to \`traits\` in \`defineGame\`.`)
  expect(() => serialize(simulation)).toThrow(`Add \`${name}\``)
})

test('an unlisted trait is still found after a load emptied the world', async () => {
  const secret = trait('secret', { value: 1 })
  using simulation = await running([colour, ...unused], (active) => {
    if (active.state.tick === 1 && active.query(colour).length === 1) active.query(colour)[0]!.add(secret)
  })
  simulation.spawn(colour)
  const saved = serialize(simulation)
  simulation.spawn(colour, unused[0]!)
  step(simulation, [])
  expect(restoreState({ ...saved, tick: 1 }, simulation).ok).toBe(true)
  expect(() => step(simulation, [])).toThrow('Add `secret`')
})

test('required traits are listed near ones first and then by name', async () => {
  const { plan } = await createEngine().traits(health, body, colour).build()
  expect(plan.requiredTraits).toEqual({ health: ['body', 'colour', 'position2D'], body: ['position2D'] })
})

test('a trait brings the traits it requires and never replaces a value that is there', async () => {
  using simulation = await running([health, body, colour])
  const whole = simulation.spawn(health)
  expect(whole.get(body)).toEqual({ mass: 2 })
  expect(whole.get(colour)).toEqual({ name: 'red' })
  expect(whole.get(position2D)).toEqual({ x: 0, y: 0 })
  const given = simulation.spawn(health, position2D({ x: 4, y: 5 }), body({ mass: 9 }))
  expect(given.get(position2D)).toEqual({ x: 4, y: 5 })
  expect(given.get(body)).toEqual({ mass: 9 })
  const later = simulation.entities.spawn(colour({ name: 'blue' }))
  later.add(health)
  expect(later.get(colour)).toEqual({ name: 'blue' })
  expect(later.has(position2D)).toBe(true)
})

test('an observer of a new entity finds its required traits', async () => {
  const { plan, content } = await createEngine()
    .traits(body)
    .observers(observe(Events.entityAdded, (_, { entity }) => expect(entity.has(position2D)).toBe(true) as never))
    .build()
  using simulation = createSimulation(plan, content, start)
  expect(simulation.spawn(body).has(position2D)).toBe(true)
})

test('a load takes an entity exactly as saved and later ones get their required traits again', async () => {
  using simulation = await running([health, body, colour])
  const bare = simulation.spawn(health({ points: 1 }))
  bare.remove(position2D, colour)
  simulation.spawn(health).set(position2D, { x: 7, y: 8 })
  const saved = serialize(simulation)
  expect(saved.entities![0]).toEqual({ health: { points: 1 }, body: { mass: 2 } })
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(serialize(simulation)).toEqual(saved)
  expect(simulation.spawn(body).has(position2D)).toBe(true)
})

test('a requirement that is not listed, loops or is a relation fails the build', async () => {
  await expect(createEngine().traits(health, body).build()).rejects.toThrow(
    '"health" requires "colour". Add `colour` to `traits` in `defineGame`.',
  )
  const looping = trait('colour', { name: '' }, { requires: [health] })
  await expect(createEngine().traits(looping, health, body).build()).rejects.toThrow('"colour" requires itself')
  const child = trait('child', {}, { requires: [childOf] })
  await expect(createEngine().traits(child, childOf).build()).rejects.toThrow('requires the relation "childOf"')
})

test('a game with init gets required traits from its first entity', () => {
  const state = newState(
    {
      traits: [body],
      init(_start, world) {
        world.spawn(body)
        return {}
      },
      update: (current) => current,
    },
    start,
  )
  expect(serialize(state).entities).toEqual([{ body: { mass: 2 }, position2D: { x: 0, y: 0 } }])
})
