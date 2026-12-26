import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  createSimulationHost,
  length3D,
  newState,
  restoreState,
  serialize,
  type WorldAsk3D,
  type WorldQuery3D,
  type SimulationHost,
} from '@automataframework/core'
import {
  addBody3D,
  loadPhysics3D,
  placeBody3D,
  setShapeEnabled3D,
  worldQuery3D,
  type SavedPhysics3D,
} from '../../../src/index.ts'
import { restoreWorld } from '../../../src/world/world.ts'
import { fallingBoxes } from '../../fixtures/falling-boxes/game.ts'
import { emptyWorld, fallingBox, point } from '../../lib/physics.ts'

const engine = await loadPhysics3D()
function room(check: (query: WorldQuery3D, own: SimulationHost) => void) {
  const box = emptyWorld(engine, { layers: ['deck'] })
  try {
    const cube = { shape: 'box', size3D: { x: 4, y: 1, z: 4 } } as const
    addBody3D(box.own, 'floor', { type: 'static', shapes: [cube] }, point(-0.5))
    addBody3D(
      box.own,
      'deck:1',
      {
        type: 'static',
        shapes: [
          { ...cube, position3D: point(-1) },
          { ...cube, layer: 'deck', ground: 'oak' },
        ],
      },
      point(1.5),
    )
    const sensor = { ...cube, sensor: true, size3D: { x: 1, y: 5, z: 1 } }
    for (const id of ['zone', 'area']) addBody3D(box.own, id, { type: 'static', shapes: [sensor, sensor] }, point(2))
    check(worldQuery3D(box.own), box.own)
  } finally {
    box.own.destroy()
  }
}

test('rays and balls hit the nearest solid surface by layer and body', () =>
  room((query, own) => {
    const from = point(5)
    for (const kind of ['ground', 'sight', 'sweep'] as const) {
      const ask = (options?: WorldAsk3D) => {
        if (kind === 'ground') return query.ground(from, 6, options)
        if (kind === 'sight') return query.sight(from, point(-1), options)
        return query.sweep(from, point(-1), 0.25, options)
      }
      const hit = ask()
      expect(hit).toMatchObject({ body: 'deck:1', ground: 'oak' })
      expect(hit!.distance).toBeCloseTo(kind === 'sweep' ? 2.75 : 3, 3)
      expect(hit!.position3D.y).toBeCloseTo(2, 3)
      expect(hit!.normal3D.y).toBeCloseTo(1, 3)
      expect(ask({ mask: ['world'] })).toMatchObject({ body: 'deck:1', ground: 'default' })
      expect(ask({ skip: ['deck:1'] })?.body).toBe('floor')
      expect(ask({ mask: [] })).toBeNull()
    }
    expect(query.ground(from, 2)).toBeNull()
    setShapeEnabled3D(own, 'deck:1', 1, false)
    expect(query.ground(from, 6)?.position3D).toEqual(point(1))
    placeBody3D(own, 'deck:1', point(10))
    expect(query.ground(from, 6)?.body).toBe('floor')
  }))

test('a sweep touches the ramp at the surface with a unit normal in world space', () => {
  const own = createSimulationHost()
  try {
    newState(fallingBoxes(engine), { players: 1, seed: 1 }, own)
    const query = worldQuery3D(own)
    const from = { x: -3.4, y: 3, z: 0 }
    const hit = query.sweep(from, { ...from, y: 0 }, 0.5)!
    expect(hit).toMatchObject({ body: 'ramp', ground: 'wood' })
    expect(length3D(hit.normal3D)).toBeCloseTo(1, 6)
    expect(hit.normal3D.x).toBeCloseTo(Math.sin(Math.PI / 12), 5)
    const ray = query.ground({ ...hit.position3D, y: 3 }, 4)!
    expect(ray.position3D.y).toBeCloseTo(hit.position3D.y, 4)
  } finally {
    own.destroy()
  }
})

test('areas list each containing sensor once in name order', () =>
  room((query, _own) => {
    expect(query.areasAt(point(1.5))).toEqual(['area', 'zone'])
    expect(query.areasAt(point(5))).toEqual([])
  }))

test('restoring keeps surface names and isolates the live snapshot from damaged or edited saves', () => {
  const box = fallingBox(engine)
  try {
    addBody3D(box.own, 'ledge', { type: 'static', shapes: [{ shape: 'sphere', radius: 1, ground: 'stone' }] }, point(7))
    const saved = serialize(box.state)
    const physics = saved.physics as SavedPhysics3D
    for (const broken of [{ format: 1 }, { ...physics, snapshot: '!!!' }, { ...physics, bodies: {} }])
      expect(() => restoreState({ ...saved, physics: broken }, box.own)).toThrow(
        'This save is damaged and cannot be read.',
      )
    const result = restoreState(saved, box.own)
    if (!result.ok) throw new Error(result.missing)
    delete physics.bodies.ledge
    expect((serialize(result.state).physics as SavedPhysics3D).bodies.ledge).toBeDefined()
    expect(worldQuery3D(box.own).ground(point(10), 5)?.ground).toBe('stone')
  } finally {
    box.own.destroy()
  }
})

test('core and 3d stay independent of physics', () => {
  for (const name of ['core', '3d']) {
    const root = join(import.meta.dirname, '../../../../', name, 'src')
    for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' }))
      if (file.endsWith('.ts'))
        expect(readFileSync(join(root, file), 'utf8')).not.toMatch(
          /['"](?:@automataframework\/|(?:\.\.\/)+)physics(?:\/|['"])/,
        )
  }
})

test('a negative sweep radius gives the same contact as a ray', () =>
  room((query, _own) => {
    const ray = query.sweep(point(5), point(-1), 0)
    expect(ray?.body).toBe('deck:1')
    expect(query.sweep(point(5), point(-1), -1)).toEqual(ray)
  }))

test('editing a save cannot change another save on the same tick', () => {
  const box = fallingBox(engine)
  try {
    const first = serialize(box.state).physics as SavedPhysics3D
    delete first.bodies.floor
    delete first.colliders['floor:0']
    delete first.grounds?.['floor:0']
    const second = serialize(box.state).physics as SavedPhysics3D
    expect(second.bodies.floor).toBeDefined()
    expect(second.colliders['floor:0']).toBeDefined()
    expect(second.grounds?.['floor:0']).toBe('default')
  } finally {
    box.own.destroy()
  }
})

test('duplicate handles and malformed collider keys cannot replace the live world', () => {
  const box = fallingBox(engine)
  try {
    const saved = serialize(box.state)
    const physics = saved.physics as SavedPhysics3D
    const { bodies, colliders } = physics
    const broken = [
      { ...physics, bodies: { ...bodies, box: bodies.floor! } },
      { ...physics, colliders: { ...colliders, 'box:0': colliders['floor:0']! } },
      { ...physics, colliders: { floor: colliders['floor:0']!, 'box:0': colliders['box:0']! } },
    ]
    for (const world of broken) expect(() => restoreWorld(box.own, world)).toThrow()
    expect(worldQuery3D(box.own).ground(point(2), 3)?.body).toBe('floor')
    for (const world of broken)
      expect(() => restoreState({ ...saved, physics: world }, box.own)).toThrow(
        'This save is damaged and cannot be read.',
      )
    expect(restoreState(saved, box.own).ok).toBe(true)
    expect(worldQuery3D(box.own).ground(point(2), 3)?.body).toBe('floor')
  } finally {
    box.own.destroy()
  }
})
