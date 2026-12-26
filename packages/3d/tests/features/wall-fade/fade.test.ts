import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  contentValue,
  createSimulationHost,
  setMotion,
  hashState,
  serialize,
  restoreState,
  newState,
  step,
  type Game,
} from '@automataframework/core'
import { physicsComponents3D } from '../../../../physics/src/index.ts'
import {
  cameras3D,
  createOrbitCamera3D,
  updateOrbitCamera3D,
  fadeable3D,
  sceneKind3D,
  resolveScene3D,
  type OrbitCamera3D,
  type Scene3D,
} from '../../../src/scene.ts'
import { world3D, wall } from '../../lib/world.ts'
const settings = cameras3D({ orbit: { pitch: 0 } })
const zero = { x: 0, y: 0, z: 0 }
const input = {
  look: { stick: zero, drag: zero, mouse: zero },
  target: {
    position3D: zero,
    velocity3D: zero,
    facing3D: { ...zero, z: -1 },
    body: 'player',
    landed: 0,
    grounded: true,
  },
  recenter: false,
}
const pair = world3D([wall('west', 1), wall('east', 2)])
test('CAM-74 only static walls without keep fade in code and JSON', () => {
  const simulation = testSimulation()
  const scene: Scene3D = {
    format: 2,
    kind: 'scene3D',
    id: 'room',
    objects: ['west', 'east', 'box', 'pillar'].map((id) => ({
      id,
      tags: id === 'pillar' ? ['keep'] : [],
      components: {
        body3D: {
          type: id === 'box' ? 'rigidbody' : id === 'east' ? 'fixed' : 'static',
          shapes: [{ id: 'ball', shape: 'sphere', radius: 1 }],
        },
      },
    })),
  }
  const kind = sceneKind3D({ components: physicsComponents3D })
  for (const resolved of [scene, contentValue(kind, JSON.parse(JSON.stringify(scene)))]) {
    const fadeable = fadeable3D(resolveScene3D(resolved))
    expect(fadeable).toEqual(['east', 'west'])
    const camera = createOrbitCamera3D(settings)
    updateOrbitCamera3D(simulation, camera, { ...input, fadeable }, pair, 1, settings)
    expect(Object.keys(camera.fades)).toEqual(fadeable)
    expect(camera.arm.value).toBe(5)
    for (const id of ['box', 'pillar']) {
      const blocked = createOrbitCamera3D(settings)
      updateOrbitCamera3D(simulation, blocked, { ...input, fadeable }, world3D([wall(id, 2)]), 1, settings)
      expect(blocked.arm.value).toBeCloseTo(1.4)
      expect(blocked.fades).toEqual({})
    }
  }
  for (const controls of [input, { ...input, fadeable: [] }]) {
    const camera = createOrbitCamera3D(settings)
    updateOrbitCamera3D(simulation, camera, controls, pair, 1, settings)
    expect(camera.fades).toEqual({})
    expect(camera.arm.value).toBeCloseTo(0.4)
  }
})
test('CAM-75 and CAM-80 sorted fades survive save and motion changes', () => {
  const game: Game<OrbitCamera3D> = {
    init: () => createOrbitCamera3D(settings),
    update(state, _inputs, simulation) {
      updateOrbitCamera3D(
        simulation,
        state.game,
        { ...input, fadeable: ['west', 'east'] },
        state.tick < 15 ? pair : null,
        state.tick,
        settings,
      )
      return state
    },
    draw() {},
  }
  function run(level: 0 | 1 | 2, reload = false) {
    setMotion(level, createSimulationHost())
    let state = newState(game, { players: 1, seed: 1 }, createSimulationHost())
    const advance = () => step(game, state, [{ down: [], sticks: {} }])
    const hashes: string[] = []
    for (let tick = 1; tick <= 33; tick++) {
      state = advance()
      const expected = tick <= 12 ? (12 - tick) / 12 : tick <= 21 ? 0 : (tick - 21) / 12
      expect(state.game.fades).toEqual(tick === 33 ? {} : { east: expected, west: expected })
      hashes.push(hashState(state))
      if (reload && (tick === 7 || tick === 18)) {
        const loaded = restoreState<OrbitCamera3D>(JSON.parse(JSON.stringify(serialize(state))), createSimulationHost())
        if (!loaded.ok) throw new Error(loaded.missing)
        state = loaded.state
      }
    }
    return hashes
  }
  const baseline = run(0)
  expect(run(0, true)).toEqual(baseline)
  expect(run(1)).toEqual(baseline)
  expect(run(2)).toEqual(baseline)
})
