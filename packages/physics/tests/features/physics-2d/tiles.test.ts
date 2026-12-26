import { expect, test } from 'bun:test'
import { type SimulationState, createSimulation, defineGame, engineFor, serialize } from '@automataframework/core'
import { module2D, type Tilemap2D } from '@automataframework/2d'
import {
  addBody2D,
  addTilemapColliders2D,
  bodyPosition2D,
  bodyRotation2D,
  bodyVelocity2D,
  loadPhysics2D,
  physicsModule2D,
  worldQuery2D,
  type SavedPhysics2D,
} from '../../../src/2d.ts'
import { floor } from '../../fixtures/crates-2d/game.ts'
import { play } from '../../lib/physics.ts'

const engine = await loadPhysics2D()
const empty = () => play(defineGame({ modules: [physicsModule2D(engine)] }))
test('a box slides across forty tiles without a seam or a hop', () => {
  const game = empty()
  try {
    addTilemapColliders2D(game.own, floor())
    const data = serialize(game.state as SimulationState).shared!.physics2D as SavedPhysics2D
    expect(Object.keys(data.colliders)).toEqual(['tilemap:yard:0'])
    addBody2D(
      game.own,
      'box',
      {
        type: 'rigidbody',
        lockRotation: true,
        velocity2D: { x: 240, y: 0 },
        shapes: [{ shape: 'box', friction: 0, size2D: { x: 16, y: 16 } }],
      },
      { x: 8, y: -8 },
    )
    for (let tick = 0; tick < 240 && bodyPosition2D(game.own, 'box').x < 632; tick++) {
      game.advance(1)
      const position = bodyPosition2D(game.own, 'box')
      expect(Math.abs(position.y + 8)).toBeLessThan(0.1)
      expect(bodyVelocity2D(game.own, 'box').x).toBeCloseTo(240 - ((tick + 1) * 0.25 * 156.96) / 60, 2)
    }
    expect(bodyPosition2D(game.own, 'box').x).toBeGreaterThanOrEqual(632)
  } finally {
    game.own.destroy()
  }
})
function hills(): Tilemap2D {
  const block = Array<number>(1024).fill(0)
  block.splice(0, 9, 1, 1, 0, 2, 2, 0, 3, 0, 4)
  block.splice(32, 10, 1, 1, 0, 0, 0, 3, 0, 0, 0, 4)
  return {
    ...floor(),
    solid: { 1: 'solid', 2: 'one-way', 3: 'slope-up', 4: 'slope-down' },
    layers: [{ id: 'hills', blocks: { '0,0': block } }],
  }
}
test('equal rows, one-way runs and diagonal slopes merge in reading order', () => {
  const game = empty()
  try {
    addTilemapColliders2D(game.own, hills(), { ground: 'grass' })
    const data = serialize(game.state as SimulationState).shared!.physics2D as SavedPhysics2D
    expect(data.oneWay).toEqual(['tilemap:yard:1'])
    expect(Object.keys(data.colliders)).toHaveLength(4)
    const at = (x: number) => worldQuery2D(game.own).ground({ x, y: -8 }, 60)
    expect(at(88)?.distance).toBeCloseTo(32)
    expect(at(136)?.distance).toBeCloseTo(16)
    expect(at(8)?.ground).toBe('grass')
    addTilemapColliders2D(game.own, floor())
    expect(at(88)?.distance).toBeCloseTo(8)
    const { solid, ...clear } = floor()
    expect(solid).toBeDefined()
    addTilemapColliders2D(game.own, clear)
    expect(at(8)).toBeNull()
  } finally {
    game.own.destroy()
  }
})
test('the scene reads body2D, ignores far scenery and builds the same map from a file and a value', async () => {
  const map = floor()
  const far = { ...map.layers[0]!, id: 'clouds', plane: 'sky' }
  const file = { ...map, layers: [far, ...map.layers] }
  const scene = {
    id: 'level',
    format: 1,
    kind: 'scene2D',
    planes: [{ id: 'sky', parallax: 0.5, haze: 0, castsShadow: false, receivesLight: false }],
    tilemaps: ['yard'],
    prefabs: {
      pickup: {
        objects: [
          {
            id: 'token',
            rotation: 30,
            position2D: { x: 8, y: 0 },
            components: { body2D: { type: 'static', shapes: [{ shape: 'circle', radius: 2 }] } },
          },
          { id: 'hero', position2D: { x: 32, y: -16 }, components: { characterController2D: {} } },
        ],
      },
    },
    objects: [
      {
        id: 'bonus',
        position2D: { x: 64, y: -32 },
        prefab: 'pickup',
        overrides: { token: { components: { body2D: { shapes: [{ shape: 'circle', radius: 4, sensor: true }] } } } },
      },
      {
        id: 'coin',
        position2D: { x: 24, y: -32 },
        components: { body2D: { type: 'static', shapes: [{ shape: 'circle', radius: 4, sensor: true }] } },
      },
    ],
  }
  const files: Record<string, unknown> = { 'content/level.json': scene, 'content/yard.json': file }
  const manifest = {
    format: 1,
    id: 'game',
    name: 'Game',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    assets: [{ id: 'stone', kind: 'image', path: 'stone.png' }],
    content: [scene, file].map(({ id, kind }) => ({ id, kind, path: 'content/' + id + '.json' })),
  }
  const read = async (path: string) =>
    new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : files[path]))
  const game = defineGame({ modules: [module2D({ scene: 'level' }), physicsModule2D(engine)] })
  const { plan, content } = await engineFor(game).build({ read })
  using simulation = createSimulation(plan, content, { players: 1, seed: 5 })
  const saved = () => serialize(simulation).shared!.physics2D as SavedPhysics2D
  expect(worldQuery2D(simulation).areasAt({ x: 24, y: -32 })).toEqual(['coin'])
  expect(worldQuery2D(simulation).areasAt({ x: 72, y: -32 })).toEqual(['bonus/token'])
  expect(bodyRotation2D(simulation, 'bonus/token')).toBeCloseTo(30)
  expect(bodyPosition2D(simulation, 'bonus/hero')).toEqual({ x: 96, y: -48 })
  expect(saved().characters?.['bonus/hero']?.id).toBe('bonus/hero')
  expect(Object.keys(saved().colliders)).toEqual(['bonus/token:0', 'bonus/hero:0', 'coin:0', 'tilemap:yard:0'])
  expect(() => addTilemapColliders2D(simulation, file, { tilemapLayers: ['clouds'] })).toThrow('clouds')
  const hit = () => worldQuery2D(simulation).ground({ x: 28, y: -16 }, 32)
  const before = hit()
  expect(before?.body).toBe('tilemap:yard')
  addTilemapColliders2D(simulation, file)
  expect(hit()).toEqual(before)
  addTilemapColliders2D(simulation, { ...file, layers: [far] })
  expect(hit()).toBeNull()
  addTilemapColliders2D(simulation, 'yard')
  expect(hit()).toEqual(before)
})
test('a standalone tilemap collides even when its layer names a plane', () => {
  const game = empty()
  try {
    const map = floor()
    const named = { ...map, layers: [{ ...map.layers[0]!, plane: 'play' }] }
    const ground = () => worldQuery2D(game.own).ground({ x: 8, y: -8 }, 16)
    addTilemapColliders2D(game.own, named)
    expect(ground()?.body).toBe('tilemap:yard')
    addTilemapColliders2D(game.own, named, { tilemapLayers: ['path'] })
    expect(ground()?.distance).toBeCloseTo(8)
  } finally {
    game.own.destroy()
  }
})
