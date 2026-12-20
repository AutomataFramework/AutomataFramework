import { expect, spyOn, test } from 'bun:test'
import { release, serialize } from '@automataframework/core'
import {
  addBody3D,
  bodyPosition3D,
  bodyRotation3D,
  bodyVelocity3D,
  loadPhysics3D,
  placeBody3D,
  removeBody3D,
  setBodyGravityScale3D,
  setBodyVelocity3D,
  setShapeEnabled3D,
  type BodyDescription3D,
  type SavedPhysics3D,
} from '../../../src/index.ts'
import { liveWorld } from '../../../src/features/world/world.ts'
import { fallingBox, point } from '../../lib/physics.ts'

const engine = await loadPhysics3D()
test('reading reuses targets, edits invalidate snapshots, and disabling the floor lets a box through', () => {
  const box = fallingBox(engine)
  try {
    box.run(() => {
      const target = point(0)
      const rotation = { ...target, w: 1 }
      const saved = () => serialize(box.state).physics as SavedPhysics3D
      const takeSnapshot = spyOn(liveWorld().world, 'takeSnapshot')
      const before = saved()
      const again = saved()
      expect(again).toEqual(before)
      expect(again.bodies).not.toBe(before.bodies)
      expect(takeSnapshot).toHaveBeenCalledTimes(1)
      placeBody3D('box', point(4), rotation)
      expect(saved().snapshot).not.toBe(before.snapshot)
      expect(takeSnapshot).toHaveBeenCalledTimes(2)
      takeSnapshot.mockRestore()
      expect(bodyPosition3D('box', target)).toBe(target)
      expect(target.y).toBe(4)
      expect(bodyRotation3D('box', rotation)).toBe(rotation)
      setBodyGravityScale3D('box', 0)
      setBodyVelocity3D('box', point(-3))
      expect(bodyVelocity3D('box', target)).toBe(target)
      expect(target.y).toBe(-3)
      setShapeEnabled3D('floor', 0, false)
      box.advance(100)
      expect(bodyPosition3D('box').y).toBeCloseTo(-1, 3)
      expect(() => setShapeEnabled3D('floor', 1, true)).toThrow('existing shape')
      removeBody3D('box')
      expect(saved().colliders).toEqual({ 'floor:0': 0 })
      expect(() => bodyPosition3D('box')).toThrow('Add body')
    })
  } finally {
    release(box.own)
  }
})

test('compound shapes move as one and invalid additions leave the id available', () => {
  const box = fallingBox(engine)
  try {
    box.run(() => {
      const collapsed: BodyDescription3D = {
        type: 'fixed',
        shapes: [{ shape: 'hull', points3D: [point(0), point(1), point(2), point(3)] }],
      }
      expect(() => addBody3D('actor', collapsed, point(0))).toThrow('four points')
      expect(() => bodyPosition3D('actor')).toThrow('Add body')
      const sphere: BodyDescription3D = { type: 'fixed', shapes: [{ shape: 'sphere', radius: 1 }] }
      expect(() => addBody3D('box', sphere, point(0))).toThrow('another body')
      expect(() =>
        addBody3D('actor', { ...sphere, shapes: [{ shape: 'sphere', radius: 1, layer: 'missing' }] }, point(0)),
      ).toThrow('Add layer')
      expect(() =>
        addBody3D('actor', JSON.parse('{"type":"fixed","shapes":[{"shape":"mesh","model":"wall"}]}'), point(0)),
      ).toThrow()
      addBody3D(
        'actor',
        {
          type: 'kinematic',
          velocity3D: point(3),
          shapes: [
            ...sphere.shapes,
            { shape: 'cylinder', radius: 1, height: 2 },
            { shape: 'capsule', radius: 1, height: 3 },
            { shape: 'hull', points3D: [point(0), point(1), { x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }] },
          ],
        },
        point(10),
      )
      box.advance(20)
      expect(bodyPosition3D('actor').y).toBeCloseTo(11, 4)
      removeBody3D('actor')
      expect(Object.keys((serialize(box.state).physics as SavedPhysics3D).colliders)).toEqual(['floor:0', 'box:0'])
    })
  } finally {
    release(box.own)
  }
})
