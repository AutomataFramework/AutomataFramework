import { test, expect } from 'bun:test'
import { step, hashState, restoreState, serialize } from '@automataframework/core'
import { sceneKind3D, resolveScene3D, openScene3D, changeObject3D } from '@automataframework/3d/scene'
import {
  addSceneBodies3D,
  physicsComponents3D,
  bodyPosition3D,
  bodyRotation3D,
  addBody3D,
  startPhysics3D,
  loadPhysics3D,
  touches3D,
  physics3D,
} from '../../../src/index.ts'
import { fallingBox, idle } from '../../lib/physics.ts'
import { settings, room } from '../../fixtures/wall-and-trigger/scene.ts'
import raw from '../../fixtures/wall-and-trigger/scene.json' with { type: 'json' }
import config from '../../fixtures/wall-and-trigger/physics.json' with { type: 'json' }
const engine = await loadPhysics3D()
const scene = sceneKind3D({ components: physicsComponents3D }).parse(raw)
function shoot(own: import('@automataframework/core').SimulationHost, id: string, x: number) {
  addBody3D(
    own,
    id,
    {
      type: 'dynamic',
      velocity3D: { x: 0, y: 0, z: 4 },
      shapes: [{ shape: 'sphere', radius: 0.25, layer: 'characters' }],
    },
    { x, y: 0, z: -4 },
  )
}
function play(json: boolean, restore: boolean) {
  const game = fallingBox(engine)
  try {
    startPhysics3D(game.own, engine, json ? physics3D(config) : settings)
    if (json) addSceneBodies3D(game.own, resolveScene3D(scene))
    else room(game.own)
    shoot(game.own, 'blocked', 0)
    shoot(game.own, 'through', 5)
    let state = game.state
    const phases: string[] = []
    for (let tick = 0; tick < 120; tick++) {
      state = step(game.game, state, [idle, idle])
      for (const touch of touches3D(game.own)) {
        expect(touch.area).toBe('tripwire')
        expect(touch.body).toBe('through')
        phases.push(touch.phase)
        if (restore && touch.phase === 'enter') {
          const saved = JSON.parse(JSON.stringify(serialize(state)))
          for (let i = 0; i < 20; i++) state = step(game.game, state, [idle, idle])
          const loaded = restoreState<number>(saved, game.own)
          if (!loaded.ok) throw new Error(loaded.missing)
          state = loaded.state
          expect(touches3D(game.own)).toEqual([touch])
        }
      }
    }
    expect(phases.join(' ')).toMatch(/^enter (stay )+leave$/)
    expect(bodyPosition3D(game.own, 'blocked').z).toBeCloseTo(-0.45, 2)
    expect(bodyPosition3D(game.own, 'through').z).toBeCloseTo(4)
    return { physics: serialize(state).physics, hash: hashState(state) }
  } finally {
    game.own.destroy()
  }
}
test('PHY-15,16,19,20 code and JSON agree through the trigger, including a reload', () => {
  expect(sceneKind3D().safeParse(raw).success).toBe(false)
  expect(physics3D(config)).toEqual(settings)
  const result = play(false, false)
  expect(play(true, false)).toEqual(result)
  expect(play(false, true)).toEqual(result)
  expect(play(true, true)).toEqual(result)
})
test('PHY-18 moving the parent moves both colliders and leaves unrelated bodies alone', () => {
  const game = fallingBox(engine)
  try {
    startPhysics3D(game.own, engine, settings)
    const state = openScene3D(scene)
    const sync = () => addSceneBodies3D(game.own, resolveScene3D(scene, state))
    sync()
    shoot(game.own, 'ball', 10)
    const before = serialize(game.state).physics
    sync()
    expect(serialize(game.state).physics).toEqual(before)
    changeObject3D(state, 'frame', { position3D: { x: 10, y: 0, z: 0 } })
    sync()
    expect(bodyPosition3D(game.own, 'wall').x).toBe(10)
    expect(bodyPosition3D(game.own, 'tripwire').x).toBe(15)
    game.advance(120)
    expect(bodyPosition3D(game.own, 'ball').z).toBeCloseTo(-0.45, 2)
    addSceneBodies3D(game.own, { objects: [] })
    expect(() => bodyPosition3D(game.own, 'wall')).toThrow('Add body')
    expect(bodyPosition3D(game.own, 'ball').x).toBe(10)
  } finally {
    game.own.destroy()
  }
})

test('prefab paths inherit world rotation and scale, and grow affects only regions', () => {
  const game = fallingBox(engine)
  try {
    startPhysics3D(game.own, engine, { gravity3D: { x: 0, y: 0, z: 0 } })
    const resolved = resolveScene3D({
      format: 1,
      id: 'yard',
      kind: 'scene3D',
      prefabs: {
        gate: {
          objects: [
            { id: 'zone', position3D: { x: 2, y: 0, z: 0 }, region: { shape: 'sphere', radius: 1 } },
            {
              id: 'post',
              components: { body3D: { type: 'fixed', shapes: [{ shape: 'capsule', height: 2, radius: 0.25 }] } },
            },
          ],
        },
      },
      objects: [{ id: 'east', prefab: 'gate', rotation3D: { x: 0, y: 1, z: 0, w: 0 }, scale3D: { x: 2, y: 2, z: 2 } }],
    })
    addSceneBodies3D(game.own, resolved, { grow: () => 2 })
    expect(bodyPosition3D(game.own, 'east/zone').x).toBe(-4)
    expect(bodyRotation3D(game.own, 'east/post').y).toBeCloseTo(1)
    addBody3D(game.own, 'probe', { type: 'dynamic', shapes: [{ shape: 'sphere', radius: 0.1 }] }, { x: -7, y: 0, z: 0 })
    game.advance(1)
    expect(touches3D(game.own)).toContainEqual({ area: 'east/zone', body: 'probe', phase: 'enter' })
    addSceneBodies3D(game.own, resolved)
    game.advance(1)
    expect(touches3D(game.own)).toContainEqual({ area: 'east/zone', body: 'probe', phase: 'leave' })
    const post = resolved.objects.find((item) => item.id === 'east/post')!
    post.world[0] = 1
    expect(() => addSceneBodies3D(game.own, resolved)).toThrow('east/post')
  } finally {
    game.own.destroy()
  }
})

for (const fresh of [false, true]) {
  test(
    fresh
      ? 'scene bodies sync after restoring into a fresh context'
      : 'rollback discards scene transforms from the future',
    () => {
      const original = fallingBox(engine)
      const target = fresh ? fallingBox(engine) : original
      try {
        const state = openScene3D(scene)
        const sync = (own: import('@automataframework/core').SimulationHost) =>
          addSceneBodies3D(own, resolveScene3D(scene, state))

        startPhysics3D(original.own, engine, settings)
        sync(original.own)
        const saved = serialize(original.state)
        changeObject3D(state, 'frame', { position3D: { x: 10, y: 0, z: 0 } })

        if (fresh) startPhysics3D(target.own, engine, settings)
        else sync(target.own)
        expect(restoreState(saved, target.own).ok).toBe(true)
        expect(bodyPosition3D(target.own, 'wall').x).toBe(0)
        sync(target.own)
        expect(bodyPosition3D(target.own, 'wall').x).toBe(10)
        expect(bodyPosition3D(target.own, 'tripwire').x).toBe(15)
      } finally {
        original.own.destroy()
        if (fresh) target.own.destroy()
      }
    },
  )
}
