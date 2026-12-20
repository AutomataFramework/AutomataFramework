import { expect, test } from 'bun:test'
import { createContext, provide, release } from '@automataframework/core'
import { cameras3D, springArm3D, type SpringArm3D } from '@automataframework/3d/scene'
import { addBody3D, loadPhysics3D, startPhysics3D, worldQuery3D } from '../../../src/index.ts'

test('CAM-25 Rapier pulls the arm in on the first wall tick as in CAM-10', async () => {
  const engine = await loadPhysics3D()
  const own = createContext()
  try {
    provide(own, () => {
      startPhysics3D(engine)
      const arm: SpringArm3D = { tier: 'far', length: 6, velocity: 0 }
      const { shoulder } = cameras3D()
      const advance = () =>
        springArm3D(arm, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, { body: 'player' }, worldQuery3D(), shoulder)
      expect(advance().tier).toBe('far')
      addBody3D(
        'wall',
        { type: 'fixed', shapes: [{ shape: 'box', size3D: { x: 20, y: 4, z: 1 } }] },
        { x: 0, y: 2, z: 4.5 },
      )
      expect(advance().tier).toBe('middle')
      expect(arm.length).toBeCloseTo(3.4, 4)
      expect(arm.length + shoulder.armRadius).toBeLessThan(4)
    })
  } finally {
    release(own)
  }
})
