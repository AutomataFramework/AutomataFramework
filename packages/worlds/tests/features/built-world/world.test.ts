import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  createSimulationHost,
  defineGame,
  newState,
  step,
  takeCheckpoint,
  type SimulationHost,
} from '@automataframework/core'
import { fadeable as sceneFadeable, fadeSweep } from '@automataframework/3d/scene'
import { followRoute2D, requestRoute } from '@automataframework/extensions/paths'
import { finalDone } from '@automataframework/extensions/goals'
import {
  addFloatingCapsule3D,
  updateFloatingCapsule,
  moveFloatingCapsule3D,
  type FloatingCapsule3D,
  bodyPosition3D,
  placeBody3D,
  loadPhysics3D,
  physicsModule3D,
} from '@automataframework/physics'
import { buildColliders, buildWorld, compileSectors, type SectorsPlan } from '../../../../world-builder/src/index.ts'
import example from '../../../../../docs/examples/sectors3D.json' with { type: 'json' }
import {
  createSectorOcclusionIndex,
  createWalker,
  readBuiltWorld,
  settleWalker,
  walkerFor,
  worldQuestions,
} from '../../../src/index.ts'
import { openBuiltWorld, setPortal } from '../../../src/play.ts'
import { goals, playRoom, start } from '../../fixtures/play-room/game.ts'
import { room } from '../../fixtures/play-room/room.ts'

function build() {
  const plan = structuredClone(example) as SectorsPlan
  const hall = plan.sectors[1]!
  hall.floorSlope2D = [0, 0.125]
  plan.sectors.push({
    ...hall,
    id: 'loft',
    floor: 1,
    loop2D: [
      [0, 10],
      [8, 10],
      [8, 14],
      [0, 14],
    ],
  })
  plan.reach.push('loft')
  plan.openings.push({ id: 'rise', kind: 'step', from: 'hall', to: 'loft', a2D: [3, 10], b2D: [5, 10], height: 2 })
  plan.openings[1]!.kind = 'partition'
  const result = compileSectors(plan)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  const world = buildWorld(result.value)
  const colliders = buildColliders(result.value)
  expect(world).toEqual(buildWorld(result.value))
  expect(colliders).toEqual(buildColliders(result.value))
  expect(() => readBuiltWorld(world, { ...colliders, revision: 'a'.repeat(64) })).toThrow(/revision/)
  return readBuiltWorld(JSON.stringify(world), JSON.stringify(colliders))
}
test('RST-19 a walker reaches each named sector across a door, sloped floor and step ramp', () => {
  const { map, blockers, reach, start: origin, clearances, stations, paths } = build()
  expect(clearances.length).toBe(paths.graph!.edges.length)
  expect(stations[0]!.id).toBe('entry')
  for (const goal of reach) {
    const actor = createWalker(map, origin)
    walkerFor(actor, map, blockers, 3)
    const end = map.places.get(goal)!
    expect(requestRoute(map, blockers, actor.walk, map.places.get(origin)!, end)).toBe(true)
    const visited = actor.walk.places.map((index) => map.positions3D[index]!)
    expect(visited).toContainEqual({ x: 2, y: 0, z: 6 })
    if (goal === 'loft')
      expect(visited.slice(-3)).toEqual([
        { x: 4, y: 0.375, z: 9 },
        { x: 4, y: 1, z: 10 },
        { x: 4, y: 1.25, z: 12 },
      ])
    let ticks = 0
    while (actor.walk.goal >= 0 && ticks++ < 600) {
      const { walk, position2D, speed } = walkerFor(actor, map, blockers, 3)
      followRoute2D(map, blockers, walk, position2D, speed)
      settleWalker(actor, map)
    }
    expect(ticks).toBeLessThan(600)
    expect(actor.position3D).toEqual(map.positions3D[end]!)
  }
})
const engine = await loadPhysics3D()
const emptyWorld = defineGame({ modules: [physicsModule3D(engine)] })
function isolated(check: (own: SimulationHost) => void) {
  const context = createSimulationHost()
  try {
    check(context)
  } finally {
    context.destroy()
  }
}
test('RST-19 fixed hulls, ground, fade, step heights and door state agree with world questions', () => {
  isolated((own) => {
    newState(emptyWorld, start, own)
    const world = build()
    const query = openBuiltWorld(own, world)
    const { scene, bodies, map, blockers } = world
    for (const { body3D } of bodies) {
      expect(body3D.type).toBe('static')
      expect(body3D.shapes.every((shape) => shape.layer === 'world' && shape.shape === 'hull')).toBe(true)
    }
    const from = { x: 2, y: 1, z: 5 },
      to = { x: 2, y: 1, z: 7 }
    expect(query.ground(from, 3)?.ground).toBe('stone')
    expect(query.ground({ x: 4, y: 2, z: 9.5 }, 3)?.position3D.y).toBeCloseTo(0.6875, 4)
    const questions = worldQuestions(query, map, blockers)
    expect(questions.route(from, to)).toHaveLength(3)
    expect(query.sight(from, to)).toBeNull()
    setPortal(own, blockers, 'door', true)
    expect(questions.route(from, to)).toBeNull()
    expect(query.sight(from, to)?.body).toBe('door')
    setPortal(own, blockers, 'door', false)
    expect(query.sight(from, to)).toBeNull()
    const fadeable = sceneFadeable(scene)
    expect(fadeable).toEqual(['hall-0', 'yard-2'])
    expect(
      fadeSweep(
        query,
        { target: { body: 'player', position3D: { ...from, x: 7 } }, fadeable },
        { ...to, x: 7 },
        { armRadius: 0.1, headHeight: 0 },
      ),
    ).toContain('hall-0')
  })
})
test('RST-19 world play snaps to a compiled start, enters areas and respawns at a checkpoint', () => {
  isolated((own) => {
    const plan = structuredClone(example) as SectorsPlan
    plan.sectors = [
      {
        ...plan.sectors[0]!,
        loop2D: [
          [-6, -7],
          [2, -7],
          [2, 7],
          [-6, 7],
        ],
      },
    ]
    plan.openings = []
    plan.reach = []
    const result = compileSectors(plan)
    if (!result.ok) throw Error('Expected a walkable room')
    const built = readBuiltWorld(
      buildWorld(result.value),
      buildColliders(result.value),
      room.objects.filter((item) => item.components?.area3D),
    )
    const { game } = playRoom(built.sceneFile)
    const state = newState(game, start, own)
    const { capsule, play, levels, memory } = state.game
    function advance(count: number, ...down: string[]) {
      for (let index = 0; index < count; index++) step(game, state, [{ down, sticks: {} }])
    }
    function enter(id: string) {
      advance(1, id)
      advance(1)
    }
    enter('appear')
    advance(5)
    expect(capsule.grounded).toBe(true)
    expect(bodyPosition3D(own, 'player').y).toBeCloseTo(1.1, 2)
    enter('flag')
    expect(takeCheckpoint(testSimulation(own))).toBe(true)
    expect(play.checkpoint).toBe('flag')
    enter('light')
    expect(capsule).toMatchObject({ gravityScale: 0.3 })
    enter('roof')
    enter('escape')
    expect(finalDone(goals, memory)).toBe(true)
    enter('exit')
    expect(levels.queue).toHaveLength(1)
    placeBody3D(own, 'player', { x: 9, y: -2, z: 0 })
    advance(36)
    expect(bodyPosition3D(own, 'player').x).toBe(0)
    expect(bodyPosition3D(own, 'player').y).toBeCloseTo(1.1, 2)
  })
})
test('RST-19 a floating capsule climbs the step without jumping', () => {
  isolated((own) => {
    const built = build()
    const game = defineGame<[], FloatingCapsule3D>({
      modules: [physicsModule3D(engine)],
      start(_options, simulation) {
        openBuiltWorld(simulation, built)
        return addFloatingCapsule3D(simulation, 'player', { x: 4, y: 1.35, z: 8 })
      },
      systems: {
        onTick: [
          (simulation) => {
            const { state } = simulation
            updateFloatingCapsule(simulation, state.game)
            moveFloatingCapsule3D(
              simulation,
              state.game,
              { direction3D: { x: 0, y: 0, z: 1 }, jumpPressed: false, jumpHeld: false, sprint: false },
              state.tick,
            )
          },
        ],
      },
    })
    const state = newState(game, start, own)
    for (let tick = 0; tick < 120 && bodyPosition3D(own, 'player').z < 11; tick++)
      step(game, state, [{ down: [], sticks: {} }])
    expect(bodyPosition3D(own, 'player').z).toBeGreaterThanOrEqual(11)
    expect(bodyPosition3D(own, 'player').y).toBeGreaterThan(2)
  })
})

test('RST-19 a closed door blocks the route around a courtyard hole until opened', () =>
  isolated((own) => {
    newState(emptyWorld, start, own)
    const plan = structuredClone(example) as SectorsPlan
    plan.sectors[0]!.holes2D = [
      [
        [3, 2],
        [3, 4],
        [5, 4],
        [5, 2],
      ],
    ]
    const result = compileSectors(plan)
    if (!result.ok) throw Error(JSON.stringify(result.problems))
    const world = readBuiltWorld(buildWorld(result.value, ['door']), buildColliders(result.value))
    const index = createSectorOcclusionIndex(world.sceneFile)
    expect(index.wallsBetween({ x: 2, y: 1, z: 3 }, { x: 6, y: 1, z: 3 })).toBe(2)
    expect(index.visible({ x: 4, y: 1, z: 3 }, { x: 4, y: -1, z: 3 })).toBe(true)
    openBuiltWorld(own, world)
    const { map, blockers } = world
    const actor = createWalker(map, 'yard')
    walkerFor(actor, map, blockers, 3)
    const route = () => requestRoute(map, blockers, actor.walk, map.places.get('yard')!, map.places.get('hall')!)
    expect(route()).toBe(false)
    setPortal(own, blockers, 'door', false)
    expect(route()).toBe(true)
  }))
