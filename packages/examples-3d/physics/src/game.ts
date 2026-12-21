import * as core from '@automataframework/core'
import * as physics from '@automataframework/physics'
import * as scene from '@automataframework/3d/scene'
import room from '../public/content/room.json' with { type: 'json' }
import crate from '../public/models/crate/manifest.json' with { type: 'json' }
import barrel from '../public/models/barrel/manifest.json' with { type: 'json' }
export const at = (x = 0, y = 0, z = 0) => ({ x, y, z })
type Fixed = { id: string; shapes: physics.ShapeDescription3D[] }
const settings = scene.cameras3D().look
const initial = () => ({ bodies: 0, status: 'statusDrop', yaw: 0, pitch: 0, speed: { x: 0, y: 0 } })
type State = ReturnType<typeof initial>
export const cargo = (index: number) => room.assets[index % room.assets.length]!
function drop(game: State) {
  const index = game.bodies++
  const { asset, position3D, turn } = cargo(index)
  const [x, y, z] = position3D
  const angle = (turn * Math.PI) / 360
  const shapes: physics.ShapeDescription3D[] =
    asset === 'crate'
      ? [{ shape: 'box', size3D: at(...crate.collision.size), position3D: at(...crate.collision.center), bounce: 0.52 }]
      : barrel.collision.hulls.map((points3D) => ({ shape: 'hull', points3D, bounce: 0.48 }))
  const height = index < 4 ? 1.6 : index < 6 ? 2.95 : 4.15
  physics.addBody3D('load' + index, { type: 'dynamic', lockRotation: true, shapes }, at(x, y! + height, z), {
    x: 0,
    y: Math.sin(angle),
    z: 0,
    w: Math.cos(angle),
  })
  game.status = 'statusDrop'
}
function reset(game: State) {
  while (game.bodies) physics.removeBody3D('load' + --game.bodies)
  Object.assign(game, initial())
  while (game.bodies < room.assets.length) drop(game)
  game.status = 'statusReset'
}
export function simulation(engine: physics.PhysicsEngine3D, bodies: Fixed[]): core.Game<State> {
  return {
    init() {
      physics.startPhysics3D(engine)
      for (const { id, shapes } of bodies) physics.addBody3D(id, { type: 'fixed', shapes }, at())
      const game = initial()
      reset(game)
      return game
    },
    update(state) {
      const game = state.game
      if (core.wasPressed('reset')) reset(game)
      if (core.wasPressed('drop')) {
        if (game.bodies < 10) drop(game)
        if (game.bodies === 10) game.status = 'statusFull'
      }
      const turns = scene.lookTurns3D(game.speed, scene.readLook3D(), settings, core.secondsFromTicks(1))
      for (const turn of Object.values(turns)) {
        game.yaw = core.clamp(game.yaw + turn.x * 0.017, -0.38, 0.38)
        game.pitch = core.clamp(game.pitch + turn.y * 0.017, -0.18, 0.18)
      }
      return state
    },
    draw() {},
  }
}
