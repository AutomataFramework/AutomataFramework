import { hostOf } from '@automataframework/core'
import { clamp, type World } from '@automataframework/core'
import {
  clips3D,
  createPoseSolver3D,
  placeFigure3D,
  playClip3D,
  pose3D,
  poseSolverLayer3D,
  spawnFigure3D,
  stepFigures3D,
  type PoseIntent3D,
  type PoseSolverState3D,
} from '@automataframework/3d/scene'
import {
  capsuleFeet3D,
  capsuleRotation3D,
  bodyVelocity3D,
  worldQuery3D,
  type FloatingCapsule3D,
} from '@automataframework/physics'

export function spawnKeeper(world: World, capsule: FloatingCapsule3D) {
  const entity = spawnFigure3D(world, 'keeper')
  playClip3D(world, entity, 'idle')
  playClip3D(world, entity, 'walk', { weight: 0 }, 1)
  playClip3D(world, entity, 'wave', { weight: 0, mask: 'spineLower' }, 2)
  const solver = createPoseSolver3D()
  animateKeeper(world, capsule, solver, false)
  return solver
}

export function animateKeeper(
  world: World,
  capsule: FloatingCapsule3D,
  solver: PoseSolverState3D,
  won: boolean,
  intent: Pick<PoseIntent3D, 'reach' | 'lookAt3D'> = {},
) {
  const entity = world.queryFirst(pose3D)!
  const { id } = capsule
  const simulation = hostOf(world)
  const position3D = capsuleFeet3D(simulation, capsule)
  const velocity3D = bodyVelocity3D(simulation, id)
  const walking = velocity3D.x ** 2 + velocity3D.z ** 2 > 0.01
  const { layers } = entity.get(clips3D)!
  layers[1]!.weight = walking ? 1 : 0
  layers[2]!.weight = won ? 1 : 0
  const floor = position3D.y
  // Lower the hips to reach low targets such as the foot of a post.
  const height = intent.reach ? clamp(intent.reach.target3D.y - floor + 0.08, 0.12, 0.95) : 0.95
  placeFigure3D(entity, {
    position3D: { ...position3D, y: floor + height },
    rotation3D: capsuleRotation3D(capsule),
  })
  const query = worldQuery3D(simulation)
  stepFigures3D(world, () => [
    poseSolverLayer3D(
      { ...intent, stance: walking ? 'walk' : 'stand', velocity3D },
      { ...query, ground: (from, reach) => query.ground(from, reach, { skip: [id] }) },
      solver,
    ),
  ])
}
