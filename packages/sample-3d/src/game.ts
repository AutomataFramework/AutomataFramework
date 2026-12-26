import { gameTick } from '@automataframework/core'
import { module3D, plainLook3D } from '@automataframework/3d'
import { spawnKeeper, animateKeeper } from './features/player/figure.ts'
import { defineGame, sharedAtom, type Simulation } from '@automataframework/core'
import { createShoulderCamera3D } from '@automataframework/3d/scene'
import { physicsModule3D, type PhysicsEngine3D } from '@automataframework/physics'
import { updateWorldPlay3D } from '@automataframework/worlds/play'
import { settings } from './features/settings/settings.ts'
import { harbour, enter, initialProgress } from './features/world/harbour.ts'
import { keeper, walk } from './features/player/keeper.ts'
import { follow } from './features/cameras/follow.ts'
import { view } from './features/view/draw.ts'

type Yard = ReturnType<typeof initialProgress> & {
  capsule: ReturnType<typeof keeper>
  solver: ReturnType<typeof spawnKeeper>
  camera: ReturnType<typeof createShoulderCamera3D>
}

export function lanternYard(engine: PhysicsEngine3D) {
  let world: ReturnType<typeof harbour>
  let options: ReturnType<typeof settings>
  let draw: ReturnType<typeof view>
  const initial = initialProgress()
  const life = sharedAtom('life', initial.life)
  const levels = sharedAtom('levels', initial.levels)
  const memory = sharedAtom('memory', initial.memory)
  const play = sharedAtom('play', initial.play)
  const capsule = sharedAtom<'capsule', ReturnType<typeof keeper> | null>('capsule', null)
  const solver = sharedAtom<'solver', ReturnType<typeof spawnKeeper> | null>('solver', null)
  const camera = sharedAtom('camera', createShoulderCamera3D())

  function start(simulation: Simulation) {
    const entities = simulation.entities
    world ??= harbour(simulation)
    const progress = enter(simulation, world)
    const player = keeper(simulation, world, progress.play, options)
    simulation.shared(play).set(progress.play)
    simulation.shared(capsule).set(player)
    simulation.shared(solver).set(spawnKeeper(entities, player))
    simulation.shared(camera).set(createShoulderCamera3D(options.cameras))
  }
  const game = defineGame({
    shared: [life, levels, memory, play, capsule, solver, camera],
    modules: [
      module3D({ looks: [plainLook3D()], look: 'automata' }),
      physicsModule3D(engine, (simulation) => (options ??= settings(simulation)).physics),
    ],
    traits: [],
    kinds: [],
    versions: [],
    systems: {
      onStart: [start],
      onTick: [
        (simulation) => {
          const state = simulation.state
          // Physics, world rules and animation update their arguments in place.
          const next = structuredClone(state.game) as Yard
          const player = next.capsule
          walk(simulation, player, next.camera.yaw, gameTick(state), options)
          updateWorldPlay3D(
            simulation,
            next.play,
            state,
            {
              ...next,
              capsule: player,
              scene: world.scene,
              goals: { format: 1, kind: 'goals', id: 'lanterns', goals: [] },
            },
            { mapPlane: world.mapPlane },
          )
          animateKeeper(simulation.entities, player, next.solver, state.outcome === 'win')
          follow(simulation, next.camera, player, gameTick(state), options)
          simulation.shared(life).set(next.life)
          simulation.shared(levels).set(next.levels)
          simulation.shared(memory).set(next.memory)
          simulation.shared(play).set(next.play)
          simulation.shared(capsule).set(player)
          simulation.shared(solver).set(next.solver)
          simulation.shared(camera).set(next.camera)
        },
      ],
      onPrepare: [
        (simulation, renderer) => {
          draw ??= view(world, options)
          draw(renderer, simulation.shared(camera).get(), simulation)
        },
      ],
    },
  })
  return game
}
