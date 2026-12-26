import { expect, test } from 'bun:test'
import {
  createEngine,
  createSimulation,
  playClip2D,
  step,
  serialize,
  restoreState,
  hashState,
} from '@automataframework/core'
import { module3D, plainLook3D, sprite3D, drawScene3D } from '../../../src/index.ts'
import { scene3D, resolveScene3D } from '../../../src/scene.ts'
import { drawEntities3D } from '../../../src/module/module.ts'
import { commands3D } from '../../../src/draw/commands.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { manifest } from '../../lib/blockout/game.ts'

test('sprite3D follows a parent transform without changing the scene format', () => {
  const sprite = { picture: 'pilot', pivot: [0.5, 1], billboard: 'y', sortingLayer: 'cast', owner: 23 }
  const scene = scene3D({
    kind: 'scene3D',
    format: 2,
    id: 'room',
    sortingLayers: ['wall', 'cast'],
    objects: [
      { id: 'lift', position3D: { x: 1, y: 2, z: 3 }, scale3D: { x: 2, y: 3, z: 1 } },
      { id: 'actor', parent: 'lift', position3D: { x: 2, y: 1, z: 0 }, components: { sprite3D: sprite } },
    ],
  })
  const renderer = fixtureRenderer()
  drawScene3D(renderer, resolveScene3D(scene))
  const { pool, sortingLayers } = renderer.shared(commands3D)
  expect(sortingLayers).toEqual(['wall', 'cast'])
  expect(pool[0]?.shape).toMatchObject({
    picture: 'pilot',
    sprite: { ...sprite, position3D: { x: 5, y: 5, z: 3 } },
    size: [2, 3],
  })
  expect(() =>
    scene3D({ ...scene, objects: [{ id: 'pilot', components: { sprite3D: { ...sprite, cutout: 2 } } }] }),
  ).toThrow()
})

test('a sprite3D plays core clip pictures on their ticks and replays to one hash', async () => {
  const clip = {
    kind: 'clip2D',
    id: 'signal',
    format: 1,
    loop: true,
    markers: [],
    frames: [
      { id: 'on', picture: 'lit', ticks: 1 },
      { id: 'off', picture: 'dark', ticks: 2 },
    ],
  }
  const project = { ...manifest, content: [{ id: 'signal', kind: 'clip2D', path: 'signal.json' }] }
  const { plan, content } = await createEngine()
    .add(module3D({ looks: [plainLook3D()] }))
    .build({
      read: async (path) => new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? project : clip)),
    })
  using simulation = createSimulation(plan, content, { players: 1, seed: 8 })
  const actor = simulation.spawn(sprite3D({ picture: 'lamp', position3D: { x: 0, y: 0, z: 0 } }))
  playClip2D(simulation, actor, 'signal')
  const saved = JSON.parse(JSON.stringify(serialize(simulation)))
  function replay() {
    const renderer = fixtureRenderer()
    const commands = renderer.shared(commands3D)
    const frames = Array.from({ length: 6 }, () => {
      drawEntities3D(simulation, renderer)
      const shape = commands.pool[commands.count - 1]!.shape
      step(simulation, [])
      return typeof shape === 'object' && 'picture' in shape && shape.picture
    })
    expect(frames).toEqual(['lit', 'dark', 'dark', 'lit', 'dark', 'dark'])
    return hashState(simulation)
  }
  const hash = replay()
  restoreState(saved, simulation)
  expect(replay()).toBe(hash)
})
