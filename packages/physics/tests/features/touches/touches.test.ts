import { expect, test } from 'bun:test'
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
    startPhysics3D(game.own, engine, { layers: ['characters', 'things'] })
    const platform = { shape: 'box' as const, size3D: { x: 5, y: 1, z: 5 } }
    addBody3D(game.own, 'floor', { type: 'fixed', shapes: [platform] }, point(-0.5))
    addBody3D(
      game.own,
      'platform',
      { type: 'fixed', shapes: [{ ...platform, layer: 'characters', mask: ['things', 'characters'] }] },
      point(2.5),
    )
    const ball = { shape: 'sphere' as const, radius: 0.5, layer: 'things', mask }
    expect(() =>
      addBody3D(game.own, 'bad', { type: 'dynamic', shapes: [{ ...ball, layer: 'missing' }] }, point(5)),
    ).toThrow('Add layer "missing"')
    addBody3D(game.own, 'ball', { type: 'dynamic', shapes: [ball] }, point(5))
    game.advance(150)
    return bodyPosition3D(game.own, 'ball').y
  } finally {
    game.own.destroy()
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
    startPhysics3D(game.own, engine, { gravity3D: point(0) })
    for (const id of ['third', 'first', 'second']) {
      addBody3D(
        game.own,
        id,
        { type: 'fixed', shapes: [{ shape: 'box', size3D: { x: 50, y: 1, z: 1 }, sensor: true }] },
        point(0),
      )
    }
    const sphere = { shape: 'sphere' as const, radius: 0.2 }
    for (let x = 19; x >= 0; x--)
      addBody3D(
        game.own,
        'ball' + x,
        { type: 'dynamic', velocity3D: point(4), shapes: [sphere, sphere] },
        { x, y: -2, z: 0 },
      )
    return Array.from({ length: 75 }, () => {
      game.advance(1)
      return touches3D(game.own)
    })
  } finally {
    game.own.destroy()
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
    startPhysics3D(game.own, engine, { layers: ['areas', 'things'] })
    const ball = { shape: 'sphere' as const, radius: 1 }
    addBody3D(
      game.own,
      'area',
      { type: 'fixed', shapes: [{ ...ball, sensor: true, layer: 'areas', mask: ['things'] }] },
      point(0),
    )
    for (const [id, layer, mask] of [
      ['inside', 'things', 'areas'],
      ['ignored', 'world', 'areas'],
      ['excluded', 'things', 'world'],
    ] as const)
      addBody3D(game.own, id, { type: 'kinematic', shapes: [{ ...ball, layer, mask: [mask] }] }, point(0))
    game.advance(1)
    expect(touches3D(game.own)).toEqual([{ area: 'area', body: 'inside', phase: 'enter' }])
    removeBody3D(game.own, 'inside')
    game.advance(1)
    expect(touches3D(game.own)).toEqual([{ area: 'area', body: 'inside', phase: 'leave' }])
  } finally {
    game.own.destroy()
  }
})
