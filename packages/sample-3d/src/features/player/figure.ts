import type { Simulation } from '@automataframework/core'
import { clips, playClip3D, pose, spawnFigure, type PoseIntent } from '@automataframework/3d/scene'
import type { FloatingCapsule3D } from '@automataframework/physics'
import { syncCapsuleFigure } from '@automataframework/worlds/play'

export function spawnKeeper(simulation: Simulation, capsule: FloatingCapsule3D) {
  const world = simulation.entities
  const entity = spawnFigure(world, 'keeper')
  playClip3D(world, entity, 'idle')
  playClip3D(world, entity, 'walk', { weight: 0 }, 1)
  playClip3D(world, entity, 'wave', { weight: 0, mask: 'spineLower' }, 2)
  syncCapsuleFigure(simulation, entity, capsule)
}

export function animateKeeper(
  simulation: Simulation,
  capsule: FloatingCapsule3D,
  won: boolean,
  walkSpeed: number,
  intent: Pick<PoseIntent, 'reach' | 'lookAt3D'> = {},
) {
  const entity = simulation.entities.queryFirst(pose)!
  entity.get(clips)!.layers[2]!.weight = won ? 1 : 0
  entity.get(pose)!.intent = intent
  syncCapsuleFigure(simulation, entity, capsule, { walkSpeed })
}
