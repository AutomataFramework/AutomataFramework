import { playSound, type Game } from '@automataframework/core'
import { createShoulderCamera3D } from '@automataframework/3d/scene'
import { bodyPosition3D, worldQuery3D, type PhysicsEngine3D } from '@automataframework/physics'
import { appearAt3D, updateWorldPlay3D } from '@automataframework/worlds/play'
import { finalDone } from '@automataframework/extensions/goals'
import { updateLevels } from '@automataframework/extensions/levels'
import { settings } from './features/settings/settings.ts'
import { harbour, enter } from './features/world/harbour.ts'
import { keeper, walk, returnToCheckpoint } from './features/player/keeper.ts'
import { lanterns } from './features/lanterns/light.ts'
import { patrol, spotted, watchman } from './features/watchman/patrol.ts'
import { follow } from './features/cameras/follow.ts'
import { view } from './features/view/draw.ts'

export function lanternYard(engine: PhysicsEngine3D) {
  let world: ReturnType<typeof harbour>
  let options: ReturnType<typeof settings>
  let lights: ReturnType<typeof lanterns>
  let draw: ReturnType<typeof view>
  function init() {
    world ??= harbour()
    lights ??= lanterns(world)
    options ??= settings()
    const progress = enter(engine, options, world)
    const capsule = keeper(world, progress.play, options)
    return {
      ...progress,
      watchman: watchman(),
      held: 0,
      count: '0 / 3',
      capsule,
      camera: createShoulderCamera3D(options.cameras),
    }
  }
  const sample: Game<ReturnType<typeof init>> = {
    init,
    update(state) {
      const { capsule, camera, play } = state.game
      walk(capsule, camera.yaw, state.tick, options)
      const { game, tick } = state
      const { levels, life, memory } = game
      updateWorldPlay3D(
        play,
        state,
        { ...game, scene: world.scene, goals: lights.goals },
        { mapPlane: world.mapPlane, fallBelow: -1 },
      )
      if (play.appearedAt === tick && life.health.now === 0) {
        life.health.now = life.health.most
        life.deadUntil = 0
      }
      const change = updateLevels(state, levels)
      if (change && !appearAt3D(play, capsule, world.scene, change.arrive!, worldQuery3D(), tick))
        throw new Error('Missing roof start.')
      if (levels.now === 'levels') {
        const position = bodyPosition3D(capsule.id)
        lights.update(game, position, tick)
        patrol(game, tick)
        if (spotted(world, game, position, tick, play.appearedAt)) returnToCheckpoint(play, capsule, tick)
      }
      if (finalDone(lights.goals, memory)) {
        playSound('dawn')
        state.outcome = 'win'
      }
      follow(camera, capsule, state.tick, options)
      return state
    },
    draw(state) {
      draw ??= view(world, options)
      draw(state.game.camera, state.game.memory, state.game.levels.now === 'roof' ? null : state.game.watchman)
    },
  }
  return sample
}
