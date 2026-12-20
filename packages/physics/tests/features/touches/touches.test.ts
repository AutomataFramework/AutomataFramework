import { expect, test } from 'bun:test'
import { release } from '@automataframework/core'
import {
  removeBody3D,
  addBody3D,
  bodyPosition3D,
  loadPhysics3D,
  startPhysics3D,
  touches3D,
  physics3D,
} from '../../../src/index.ts'
import { fallingBox, point } from '../../lib/physics.ts'
const engine = await loadPhysics3D()
function height(mask: string[]) {
  const game = fallingBox(engine)
  try {
    return game.run(() => {
      startPhysics3D(engine, { layers: ['characters', 'things'] })
      const platform = { shape: 'box' as const, size3D: { x: 5, y: 1, z: 5 } }
      addBody3D('floor', { type: 'fixed', shapes: [platform] }, point(-0.5))
      addBody3D(
        'platform',
        { type: 'fixed', shapes: [{ ...platform, layer: 'characters', mask: ['things', 'characters'] }] },
        point(2.5),
      )
      const ball = { shape: 'sphere' as const, radius: 0.5, layer: 'things', mask }
      expect(() => addBody3D('bad', { type: 'dynamic', shapes: [{ ...ball, layer: 'missing' }] }, point(5))).toThrow(
        'Add layer "missing"',
      )
      addBody3D('ball', { type: 'dynamic', shapes: [ball] }, point(5))
      game.advance(150)
      return bodyPosition3D('ball').y
    })
  } finally {
    release(game.own)
  }
}
test('PHY-17 masks select the platform or the floor', () => {
  expect(height(['world'])).toBeCloseTo(0.5, 2)
  expect(height(['world', 'characters'])).toBeCloseTo(3.5, 2)
  expect(() => physics3D({ layers: Array.from({ length: 16 }, (_, i) => String(i)) })).toThrow('16 physics layers')
})
function cross() {
  const game = fallingBox(engine)
  try {
    return game.run(() => {
      startPhysics3D(engine, { gravity3D: point(0) })
      for (const id of ['third', 'first', 'second']) {
        addBody3D(
          id,
          { type: 'fixed', shapes: [{ shape: 'box', size3D: { x: 50, y: 1, z: 1 }, sensor: true }] },
          point(0),
        )
      }
      const sphere = { shape: 'sphere' as const, radius: 0.2 }
      for (let x = 19; x >= 0; x--)
        addBody3D('ball' + x, { type: 'dynamic', velocity3D: point(4), shapes: [sphere, sphere] }, { x, y: -2, z: 0 })
      return Array.from({ length: 75 }, () => {
        game.advance(1)
        return touches3D()
      })
    })
  } finally {
    release(game.own)
  }
}
test('PHY-21 three sensors report twenty compound bodies once each in id order', () => {
  const frames = cross()
  expect(cross()).toEqual(frames)
  const enter = frames.flat().filter((touch) => touch.phase === 'enter')
  expect(enter).toHaveLength(3 * 20)
  const pairs = enter.map((touch) => touch.area + '/' + touch.body)
  expect(pairs).toEqual([...new Set(pairs)].toSorted())
})

test('fixed sensors see kinematic solids through mutual masks and report removal', () => {
  const game = fallingBox(engine)
  try {
    game.run(() => {
      startPhysics3D(engine, { layers: ['areas', 'things'] })
      const ball = { shape: 'sphere' as const, radius: 1 }
      addBody3D(
        'area',
        { type: 'fixed', shapes: [{ ...ball, sensor: true, layer: 'areas', mask: ['things'] }] },
        point(0),
      )
      for (const [id, layer, mask] of [
        ['inside', 'things', 'areas'],
        ['ignored', 'world', 'areas'],
        ['excluded', 'things', 'world'],
      ] as const)
        addBody3D(id, { type: 'kinematic', shapes: [{ ...ball, layer, mask: [mask] }] }, point(0))
      game.advance(1)
      expect(touches3D()).toEqual([{ area: 'area', body: 'inside', phase: 'enter' }])
      removeBody3D('inside')
      game.advance(1)
      expect(touches3D()).toEqual([{ area: 'area', body: 'inside', phase: 'leave' }])
    })
  } finally {
    release(game.own)
  }
})
