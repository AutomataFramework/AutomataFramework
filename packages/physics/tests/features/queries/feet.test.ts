import { test, expect } from 'bun:test'
import { createContext, provide, release, newState, type WorldQuery3D } from '@automataframework/core'
import { loadPhysics3D, worldQuery3D } from '../../../src/index.ts'
import { fallingBoxes } from '../../fixtures/falling-boxes/game.ts'
import {
  compose3D,
  createPoseSolver3D,
  jointWorld3D,
  poseFigure3D,
  poseSolverLayer3D,
} from '@automataframework/3d/scene'
import { figure } from '../../../../3d/tests/fixtures/pose-numbers/pose.ts'
import { ramp, angle } from '../../../../3d/tests/fixtures/pose-numbers/ramp.ts'
import { bendyFull } from '../../../../3d/tests/lib/figure-fixture.ts'
import { glb } from '../../../../3d/tests/lib/glb.ts'
test('PHY-90 Rapier falling-boxes ramp matches the analytic ground under both feet', async () => {
  const engine = await loadPhysics3D()
  const { rig } = figure(glb(bendyFull()))
  function feet(query: WorldQuery3D, x: number, y: number) {
    const layer = poseSolverLayer3D({ stance: 'stand' }, query, createPoseSolver3D())
    const matrices: number[] = []
    for (let tick = 0; tick < 90; tick++) poseFigure3D(rig, [layer], compose3D({ x, y: y + 1.25, z: 0 }), matrices)
    return ['footLeft', 'footRight'].flatMap((name) => {
      const joint = jointWorld3D(rig, matrices, name, new Float32Array(16))
      return [joint[12]! - x, joint[13]! - y, joint[14]!]
    })
  }
  const own = createContext()
  try {
    provide(own, () => {
      newState(fallingBoxes(engine), { players: 1, seed: 1 })
      const fake = feet(ramp, 0, 0)
      const real = feet(worldQuery3D(), -3.4, 0.62 + 0.12 / Math.cos(angle))
      for (const [index, value] of real.entries()) expect(value).toBeCloseTo(fake[index]!, 2)
    })
  } finally {
    release(own)
  }
})
