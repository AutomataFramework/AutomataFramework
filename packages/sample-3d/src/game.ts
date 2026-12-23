import { spawnKeeper, animateKeeper } from './features/player/figure.ts'
import { defineGame, set, type Start, type Simulation } from '@automataframework/core'
import { createShoulderCamera3D } from '@automataframework/3d/scene'
import { physicsModule3D, type PhysicsEngine3D } from '@automataframework/physics'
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
  function start(_: Start, simulation: Simulation) {
    const entities = simulation.entities
    world ??= harbour(simulation)
    const progress = enter(world)
    const capsule = keeper(world, progress.play, options)
    return {
      ...progress,
      capsule,
      solver: spawnKeeper(entities, capsule),
      camera: createShoulderCamera3D(options.cameras),
    }
  }
  const game = defineGame<[], ReturnType<typeof start>>({
    modules: [physicsModule3D(engine, (simulation) => (options ??= settings(simulation)).physics)],
    traits: [],
    kinds: [],
    versions: [],
    start,
    systems: {
      onTick: [
        (simulation) => {
          const state = simulation.state
          const { capsule, camera, play } = state.game
          walk(simulation, capsule, camera.yaw, state.tick, options)
          updateWorldPlay3D(
            simulation,
            play,
            state,
            {
              ...state.game,
              scene: world.scene,
              goals: { format: 1, kind: 'goals', id: 'lanterns', goals: [] },
            },
            { mapPlane: world.mapPlane },
          )
          animateKeeper(simulation.entities, capsule, state.game.solver, state.outcome === 'win')
          follow(simulation, camera, capsule, state.tick, options)
        },
      ],
      draw: [
        set('draw', [
          (state, _inputs, simulation) => {
            draw ??= view(world, options)
            draw(state.game.camera, simulation.entities)
          },
        ]),
      ],
    },
  })
  return game
}
