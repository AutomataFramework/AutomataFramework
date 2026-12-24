import { hostOf } from '@automataframework/core'
import { fixtureRenderer } from '../../../../3d/tests/lib/renderer.ts'
import { defineGame, stick, type Playable } from '@automataframework/core'
import { drawBox3D, drawScene3D, drawCapsule3D, clear3D, camera3D } from '../../../../3d/src/index.ts'
import { resolveScene3D } from '@automataframework/3d/scene'
import {
  addSceneBodies3D,
  addFloatingCapsule3D,
  updateFloatingCapsule3D,
  moveFloatingCapsule3D,
  physicsModule3D,
  bodyPosition3D,
  type PhysicsEngine3D,
  type FloatingCapsule3D,
} from '@automataframework/physics'
import { compileEnvironment3D } from '../../../src/index.ts'
import { harbour } from './harbour.ts'

const file = structuredClone(harbour)
const quay = file.sectors[0]!
const yard = file.sectors[1]!
file.map!.legend[0]!.label = 'Sectors'
quay.pieces!.find((item) => item.id === 'bench-north')!.position3D.x = 0
quay.name = 'Quay'
yard.name = 'Yard'
yard.legend = 'place'
quay.size3D.x = 14
yard.size3D.x = 14
const gate = file.portals[0]!
gate.size3D = { x: 0.3, y: 3, z: 2 }
gate.position3D.y = 1.5
file.pieces.wall = {
  parts: [
    {
      id: 'wall',
      shape: 'box',
      position3D: { x: 0, y: 1.6, z: 0 },
      size3D: { x: 3, y: 3.2, z: 0.2 },
      color: '#bd6745',
    },
  ],
}
const tree = quay.pieces!.find((item) => item.id === 'tree')!
tree.position3D.z = -2
quay.pieces!.push({ id: 'wall', piece: 'wall', position3D: { x: 3, y: 0, z: -3 } })
export const world = compileEnvironment3D(file)
const scene = resolveScene3D(world.scene)
export function walk(engine: PhysicsEngine3D): Playable<FloatingCapsule3D> {
  const game = defineGame<[], FloatingCapsule3D>({
    modules: [physicsModule3D(engine, () => ({ layers: ['sectors'] }))],
    start(_options, simulation) {
      addSceneBodies3D(simulation, scene)
      return addFloatingCapsule3D(simulation, 'player', { x: 0, y: 1.1, z: 0 })
    },
    systems: {
      onTick: [
        (simulation) => {
          const { state } = simulation
          const [direction] = stick(simulation, 'move')
          const x = bodyPosition3D(simulation, 'player').x < 0 ? Math.max(0, direction) : direction
          updateFloatingCapsule3D(simulation, state.game)
          moveFloatingCapsule3D(
            simulation,
            state.game,
            { direction3D: { x, y: 0, z: 0 }, jumpPressed: false, jumpHeld: false, sprint: false },
            state.tick,
          )
        },
      ],
    },
  })
  return {
    ...game,
    draw(frame) {
      const own = hostOf(frame)

      const position3D = bodyPosition3D(own, 'player')
      const x = position3D.x + 1
      clear3D(fixtureRenderer(own), '#375778')
      camera3D(fixtureRenderer(own), { position3D: { x: x - 2, y: 5, z: 8 }, target3D: { x, y: 1, z: 0 } })
      for (const sector of file.sectors)
        drawBox3D(fixtureRenderer(own), {
          position3D: bodyPosition3D(own, sector.id + '-floor'),
          scale3D: { ...sector.size3D, y: 0.1 },
          color: sector === quay ? '#589795' : '#bba576',
        })
      drawScene3D(fixtureRenderer(own), scene)
      drawBox3D(fixtureRenderer(own), { position3D: gate.position3D, scale3D: gate.size3D, color: '#ec954b' })
      drawCapsule3D(fixtureRenderer(own), { position3D, scale3D: { x: 0.6, y: 0.6, z: 0.6 }, color: '#ff6655' })
    },
  }
}
