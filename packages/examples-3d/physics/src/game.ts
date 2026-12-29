import { degreesPerRadian, startTurntable, turnView } from '../../shared/src/turntable.ts'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as physics from '@automataframework/physics'
import type room from '../public/content/room.json'
import crate from '../public/models/crate/manifest.json' with { type: 'json' }
import barrel from '../public/models/barrel/manifest.json' with { type: 'json' }
export const at = (x = 0, y = 0, z = 0) => ({ x, y, z })
type Fixed = { id: string; shapes: physics.ShapeDescription3D[] }
export const framing = {
  target3D: at(6, 2.45, 3),
  distance: 8.4,
  fieldOfView: 43,
  yawLow: -0.38 * degreesPerRadian,
  yawHigh: 0.38 * degreesPerRadian,
  pitchLow: -0.18 * degreesPerRadian,
  pitchHigh: 0.18 * degreesPerRadian,
}
const initial = () => ({ bodies: 0, status: 'statusDrop', ...startTurntable(framing) })
type State = ReturnType<typeof initial>
type Cargo = typeof room.assets
export function physicsGame(
  engine: physics.PhysicsEngine3D,
  bodies: Fixed[],
  assets: Cargo,
): core.GameDefinition<State> {
  const { size, center } = crate.collision
  const box = { shape: 'box' as const, size3D: at(...size), position3D: at(...center), bounce: 0.52 }
  function drop(simulation: core.Simulation, game: State) {
    const index = game.bodies++
    const { asset, position3D, turn } = assets[index % assets.length]!
    const [x, y, z] = position3D
    const angle = (turn * Math.PI) / 360
    const shapes: physics.ShapeDescription3D[] =
      asset === 'crate' ? [box] : barrel.collision.hulls.map((points3D) => ({ shape: 'hull', points3D, bounce: 0.48 }))
    const height = index < 4 ? 1.6 : index < 6 ? 2.95 : 4.15
    const rotation = { ...at(0, Math.sin(angle)), w: Math.cos(angle) }
    const body = { type: 'rigidbody' as const, lockRotation: true, shapes }
    physics.addBody3D(simulation, 'load' + index, body, at(x, y! + height, z), rotation)
    game.status = 'statusDrop'
  }
  function reset(simulation: core.Simulation, game: State) {
    while (game.bodies) physics.removeBody3D(simulation, 'load' + --game.bodies)
    Object.assign(game, initial())
    while (game.bodies < assets.length) drop(simulation, game)
    game.status = 'statusReset'
  }

  return core.defineGame<[], State>({
    modules: [physics.physicsModule3D(engine)],
    traits: [],
    kinds: [],
    versions: [],
    start(_start, simulation) {
      for (const { id, shapes } of bodies)
        if (!assets.some((item) => item.id === id)) physics.addBody3D(simulation, id, { type: 'static', shapes }, at())
      const game = initial()
      reset(simulation, game)
      return game
    },
    systems: {
      onTick: [
        (simulation) => {
          const { state } = simulation
          const game = state.game
          if (core.wasPressed(simulation, 'reset')) reset(simulation, game)
          if (core.wasPressed(simulation, 'drop')) {
            if (game.bodies < 10) drop(simulation, game)
            if (game.bodies === 10) game.status = 'statusFull'
          }
          if (core.wasPressed(simulation, 'recenter')) Object.assign(game, startTurntable(framing))
          turnView(scene.readLook(simulation), game, framing)
        },
      ],
    },
  })
}
