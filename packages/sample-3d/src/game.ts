import { spawnKeeper, animateKeeper } from './features/player/figure.ts'
import type { Game, Start, World } from '@automataframework/core'
import { createShoulderCamera3D } from '@automataframework/3d/scene'
import type { PhysicsEngine3D } from '@automataframework/physics'
import { updateWorldPlay3D } from '@automataframework/worlds/play'
import { settings } from './features/settings/settings.ts'
import { harbour, enter } from './features/world/harbour.ts'
import { keeper, walk } from './features/player/keeper.ts'
import { follow } from './features/cameras/follow.ts'
import { view } from './features/view/draw.ts'

export function lanternYard(engine: PhysicsEngine3D) {
  let world: ReturnType<typeof harbour>
  let options: ReturnType<typeof settings>
  let draw: ReturnType<typeof view>
  function init(_: Start, entities: World) {
    world ??= harbour()
    options ??= settings()
    const progress = enter(engine, options, world)
    const capsule = keeper(world, progress.play, options)
    return {
      ...progress,
      capsule,
      solver: spawnKeeper(entities, capsule),
      camera: createShoulderCamera3D(options.cameras),
    }
  }
  const game: Game<ReturnType<typeof init>> = {
    init,
    update(state) {
      const { capsule, camera, play } = state.game
      walk(capsule, camera.yaw, state.tick, options)
      updateWorldPlay3D(
        play,
        state,
        {
          ...state.game,
          scene: world.scene,
          goals: { format: 1, kind: 'goals', id: 'lanterns', goals: [] },
        },
        { mapPlane: world.mapPlane },
      )
      animateKeeper(state.world, capsule, state.game.solver, state.outcome === 'win')
      follow(camera, capsule, state.tick, options)
      return state
    },
    draw(state) {
      draw ??= view(world, options)
      draw(state.game.camera, state.world)
    },
  }
  return game
}
