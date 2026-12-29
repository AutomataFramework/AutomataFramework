import { expect, test } from 'bun:test'
import {
  createFeel,
  createSimulation,
  defineGame,
  engineFor,
  Events,
  gameTick,
  ticksPerSecond,
  hashState,
  observe,
  restoreState,
  serialize,
  step,
  swapContent,
  type Simulation,
} from '@automataframework/core'
import { resolveScene, sceneKind3D } from '@automataframework/3d/scene'
import {
  removeBody2D,
  loadPhysics2D,
  addSceneBodies2D,
  moveCharacter2D,
  physicsModule2D,
  type SavedPhysics2D,
  movementSchema2D,
  bodyPosition2D,
} from '../../../src/2d.ts'
import {
  footsteps,
  loadPhysics3D,
  addSceneBodies3D,
  moveCharacter3D,
  physicsModule3D,
  physicsComponents3D,
  type FloatingSettings3D,
  type SavedPhysics3D,
  movementSchema3D,
  bodyPosition3D,
} from '../../../src/index.ts'
import { emptyWorld, play } from '../../lib/physics.ts'

const engine2D = await loadPhysics2D()
const engine3D = await loadPhysics3D()
const hero = 'hero'
const scene = sceneKind3D({ components: physicsComponents3D }).schema.parse({
  format: 2,
  id: 'room',
  kind: 'scene3D',
  objects: [
    { id: hero, position3D: { x: 0, y: 1.1, z: 0 }, components: { characterController3D: { movement: 'walk' } } },
    {
      id: 'floor',
      position3D: { x: 0, y: -0.5, z: 0 },
      components: {
        body3D: { type: 'static', shapes: [{ id: 'box', shape: 'box', size3D: { x: 200, y: 1, z: 10 } }] },
      },
    },
  ],
})
function spawn(simulation: Simulation, flat: boolean) {
  if (!flat) return addSceneBodies3D(simulation, resolveScene(scene))
  addSceneBodies2D(simulation, {
    format: 1,
    id: 'room',
    kind: 'scene2D',
    objects: [
      { id: hero, position2D: { x: 0, y: -17.6 }, components: { characterController2D: { movement: 'walk' } } },
      {
        id: 'floor',
        position2D: { x: 0, y: 4 },
        components: { body2D: { type: 'static', shapes: [{ shape: 'box', size2D: { x: 1000, y: 8 } }] } },
      },
    ],
  })
}
async function walker(flat: boolean, speed: number, jump = false, stepDistance?: number, format = 1) {
  const steps: number[] = [],
    jumps: number[] = [],
    lands: number[] = []
  const file = {
    format,
    kind: flat ? 'movement2D' : 'movement3D',
    id: 'walk',
    movement: { speed, acceleration: 300000, stepDistance, ...(format === 2 && { dynamics: 'secondOrder' }) },
  }
  const manifest = {
    format: 1,
    id: 'game',
    name: 'Test',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    assets: [],
    content: [{ id: file.id, kind: file.kind, path: 'config/walk.json' }],
  }
  const game = defineGame({
    modules: [flat ? physicsModule2D(engine2D) : physicsModule3D(engine3D)],
    observers: [
      observe(Events.step, (simulation, impact) => {
        expect(impact.target).toBe(hero)
        steps.push(gameTick(simulation))
      }),
      observe(Events.jump, (simulation) => void jumps.push(gameTick(simulation))),
      observe(Events.land, (_, impact) => void lands.push(impact.strength!)),
    ],
    systems: {
      onStart: [(simulation) => spawn(simulation, flat)],
      onTick: [
        (simulation) => {
          const tick = gameTick(simulation)
          const x = tick < 8 ? 0 : 1
          const input = { jumpPressed: jump && tick === 10, jumpHeld: jump && tick >= 10 }
          if (flat) moveCharacter2D(simulation, hero, { ...input, direction2D: { x, y: 0 }, dropDown: false })
          else moveCharacter3D(simulation, hero, { ...input, direction3D: { x, y: 0, z: 0 }, sprint: false })
        },
      ],
    },
  })
  const build = (floating?: FloatingSettings3D) =>
    engineFor(game).build({
      read: async (path) =>
        new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : { ...file, floating })),
    })
  const { plan, content } = await build()
  const simulation = createSimulation(plan, content, { players: 1, seed: 42 })
  function advance(ticks: number) {
    for (let tick = 0; tick < ticks; tick++) step(simulation, [])
  }
  const saved = () => serialize(simulation)
  function phase() {
    const state = saved()
    if (flat) {
      const capsule = (state.shared!.physics2D as SavedPhysics2D).characters!.hero!
      expect(capsule.appeared).toBe(0)
      return capsule.stepPhase
    }
    return (state.physics as SavedPhysics3D).characters!.hero!.capsule.stepPhase
  }
  const x = () => (flat ? bodyPosition2D(simulation, hero).x : bodyPosition3D(simulation, hero).x)
  return { simulation, build, steps, jumps, lands, advance, saved, phase, x }
}
for (const flat of [true, false]) {
  const unit = flat ? 22.4 : 1.4
  const view = flat ? '2D' : '3D'
  test(view + ' converts saved distance with the configured running step length exactly once', async () => {
    const walk = await walker(flat, unit, false, unit * 2)
    using simulation = walk.simulation
    walk.advance(9)
    const saved = JSON.parse(JSON.stringify(walk.saved()))
    const character = (flat ? saved.shared.physics2D : saved.physics).characters.hero
    delete (flat ? character : character.capsule).stepPhase
    character.distanceSinceStep = unit * 1.5
    expect(restoreState(saved, simulation).ok).toBe(true)
    expect(walk.phase()).toBeCloseTo(0.75)
    expect(restoreState(walk.saved(), simulation).ok).toBe(true)
    expect(walk.phase()).toBeCloseTo(0.75)
    walk.advance(ticksPerSecond / 2)
    expect(walk.steps).toHaveLength(1)
    expect(walk.phase()).toBeCloseTo(1)
  })
  for (const ticks of [120, 12, 2]) {
    test(view + ' walks three strides in ' + ticks + ' ticks and repeats each step after rollback', async () => {
      const walk = await walker(flat, (unit * 3 * 60) / ticks)
      using simulation = walk.simulation
      walk.advance(8 + ticks / 2)
      const save = JSON.parse(JSON.stringify(walk.saved()))
      walk.advance(ticks / 2)
      const hash = hashState(simulation)
      expect(walk.x()).toBeCloseTo(3 * unit, 3)
      expect(walk.steps).toHaveLength(3)
      expect(walk.phase()).toBeCloseTo(3, 3)
      const after = walk.steps.filter((tick) => tick >= 8 + ticks / 2)
      expect(restoreState(save, simulation).ok).toBe(true)
      walk.steps.length = 0
      walk.advance(ticks / 2)
      expect(walk.steps).toEqual(after)
      expect(hashState(simulation)).toBe(hash)
    })
  }
  test(view + ' keeps a walk just short of one stride until the next tick', async () => {
    const walk = await walker(flat, 0.999999 * unit * 60)
    using simulation = walk.simulation
    walk.advance(8)
    step(simulation, [])
    expect(walk.steps).toEqual([])
    expect(walk.phase()).toBeCloseTo(0.999999, 6)
    walk.advance(1)
    expect(walk.steps).toEqual([9])
    expect(walk.phase()).toBeCloseTo(1.999998, 6)
  })
  test(view + ' keeps half a stride after two steps in one tick', async () => {
    const half = await walker(flat, 2.5 * unit * 60)
    using simulation = half.simulation
    half.advance(8)
    step(simulation, [])
    expect(half.steps).toEqual([8, 8])
    expect(half.phase()).toBeCloseTo(2.5, 4)
  })
  test(view + ' jump and landing replay the height and hash from mid-flight', async () => {
    const run = await walker(flat, 0, true)
    using simulation = run.simulation
    run.advance(25)
    const saved = JSON.parse(JSON.stringify(run.saved()))
    run.advance(110)
    expect(run.jumps).toEqual([10])
    expect(run.lands).toHaveLength(1)
    expect(run.lands[0]).toBeGreaterThan(flat ? 30 : 1.9)
    const hash = hashState(simulation)
    expect(restoreState(saved, simulation).ok).toBe(true)
    run.advance(110)
    expect(run.lands).toEqual([run.lands[0]!, run.lands[0]!])
    expect(hashState(simulation)).toBe(hash)
  })
  test(view + ' rejects a subnormal stride at runtime before it can stall a tick', async () => {
    const walk = await walker(flat, 1, false, Number.MIN_VALUE)
    using simulation = walk.simulation
    walk.advance(8)
    expect(() => step(simulation, [])).toThrow('stepDistance')
  })
}
test('a floating radius edit rebuilds a 3D character with the same movement file', async () => {
  const walk = await walker(false, 1)
  using simulation = walk.simulation
  walk.advance(9)
  const changed = await walk.build({ radius: 0.4 })
  expect(swapContent(simulation, changed.content)).toEqual(['walk'])
  spawn(simulation, false)
  expect((walk.saved().physics as SavedPhysics3D).characters!.hero!.capsule.floating.radius).toBe(0.4)
})
test('hitstop leaves a late jump and a buffered landing on their original game ticks', () => {
  for (const late of [true, false]) {
    const heard: number[][] = []
    let frame = 0
    const game = defineGame({
      modules: [
        physicsModule2D(engine2D),
        createFeel({ format: 1, kind: 'feel', id: 'feel', entries: [{ id: 'pause', event: 'hit', hitstopTicks: 40 }] }),
      ],
      observers: [observe(Events.jump, (simulation) => void heard.push([frame, gameTick(simulation)]))],
      systems: {
        onStart: [
          (simulation) =>
            addSceneBodies2D(simulation, {
              format: 1,
              id: 'stage',
              kind: 'scene2D',
              objects: [
                { id: hero, position2D: { x: 0, y: late ? -17.6 : -49.6 }, components: { characterController2D: {} } },
                {
                  id: 'floor',
                  position2D: { x: 0, y: 1 },
                  components: { body2D: { type: 'static', shapes: [{ shape: 'box', size2D: { x: 320, y: 2 } }] } },
                },
              ],
            }),
        ],
        onTick: [
          (simulation) => {
            const tick = gameTick(simulation)
            if (late && tick === 4) removeBody2D(simulation, 'floor')
            if (tick === (late ? 4 : 36)) simulation.trigger(Events.hit)
            moveCharacter2D(simulation, hero, {
              direction2D: { x: 0, y: 0 },
              jumpPressed: tick === (late ? 6 : 36),
              jumpHeld: false,
              dropDown: false,
            })
          },
        ],
      },
    })
    const running = play(game)
    using own = running.own
    for (; frame < (late ? 47 : 80); frame++) running.advance(1)
    expect(heard).toEqual(late ? [[46, 6]] : [[78, 38]])
    expect(bodyPosition2D(own, hero).y).toBeLessThan(-17.6)
  }
})
test('stepDistance accepts only positive finite lengths in either schema', () => {
  for (const schema of [movementSchema2D, movementSchema3D]) {
    for (const stepDistance of [-1, -0, 0, NaN, Infinity, -Infinity])
      expect(schema.safeParse({ movement: { stepDistance } }).success).toBe(false)
    for (const stepDistance of [Number.MIN_VALUE, Number.EPSILON, 1, Number.MAX_VALUE])
      expect(schema.safeParse({ movement: { stepDistance } }).success).toBe(true)
  }
  expect(movementSchema3D.parse({}).movement).not.toHaveProperty('stepDistance')
})
test('removing the last restored 3D scene character omits its save keys again', async () => {
  const walk = await walker(false, 1)
  using simulation = walk.simulation
  walk.advance(9)
  expect(restoreState(walk.saved(), simulation).ok).toBe(true)
  addSceneBodies3D(simulation, resolveScene({ ...scene, objects: [] }))
  const saved = walk.saved().physics
  expect(saved).not.toHaveProperty('characters')
  expect(saved).not.toHaveProperty('movementFiles')
  expect(() => bodyPosition3D(simulation, hero)).toThrow(/Add body/)
})
test('a 3D world without scene characters keeps its original envelope', () => {
  const game = emptyWorld(engine3D)
  using own = game.own
  expect(() => bodyPosition3D(own, hero)).toThrow(/Add body/)
  expect(Object.keys(serialize(game.state).physics as SavedPhysics3D)).toEqual([
    'format',
    'snapshot',
    'bodies',
    'colliders',
    'grounds',
    'inside',
    'touches',
  ])
})

async function trace(flat: boolean, restore: boolean) {
  const walk = await walker(flat, flat ? 16 : 1, true, undefined, 2)
  using simulation = walk.simulation
  const hashes = []
  for (let tick = 0; tick < 320; tick++) {
    if (restore && (tick === 14 || tick === 300)) {
      const saved = JSON.parse(JSON.stringify(walk.saved()))
      expect(restoreState(saved, simulation).ok).toBe(true)
    }
    walk.advance(1)
    hashes.push(hashState(simulation))
  }
  return hashes
}
for (const flat of [false, true]) {
  test(
    (flat ? '2D' : '3D') + ' second-order character hashes agree every tick and after a tick-300 restore',
    async () => {
      const first = await trace(flat, false)
      expect(await trace(flat, false)).toEqual(first)
      expect(await trace(flat, true)).toEqual(first)
    },
  )
}

test('walk, transition, run and sprint keep one phase across speed changes', async () => {
  const walk = await walker(false, 5)
  using simulation = walk.simulation
  const capsule = { stepPhase: 0 }
  const impact = { target: hero, position3D: { x: 0, y: 0, z: 0 } }
  for (const [speed, length] of [
    [2, 0.7],
    [3.5, 1.05],
    [5, 1.4],
    [7.5, 1.4],
  ] as const) {
    const start = capsule.stepPhase
    footsteps(simulation, capsule, speed / ticksPerSecond, { speed: 5 }, impact)
    expect(capsule.stepPhase - start).toBeCloseTo(speed / ticksPerSecond / length, 10)
  }
  expect(walk.steps).toEqual([])
  const start = capsule.stepPhase
  expect(footsteps(simulation, capsule, 1, { speed: 5 }, impact, 0.5)).toBe(2)
  expect(capsule.stepPhase).toBeCloseTo(start + 2)
  expect(walk.steps).toEqual([0, 0])
})

test('a full walking share keeps the walking length and an extreme phase cannot flood a tick', async () => {
  const walk = await walker(false, 5)
  using simulation = walk.simulation
  const capsule = { stepPhase: 0 }
  const movement = { speed: 5, walkShare: 1, walkStepDistance: 0.5 }
  const impact = { target: hero }
  footsteps(simulation, capsule, movement.speed / ticksPerSecond, movement, impact)
  expect(capsule.stepPhase).toBeCloseTo(10 / ticksPerSecond)
  capsule.stepPhase = Number.MAX_VALUE
  expect(() => footsteps(simulation, capsule, 1, movement, impact)).toThrow('stepDistance')
  expect(walk.steps).toEqual([])
})
